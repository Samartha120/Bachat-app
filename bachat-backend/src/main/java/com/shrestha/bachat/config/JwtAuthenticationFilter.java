package com.shrestha.bachat.config;

import com.shrestha.bachat.repository.UserRepository;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.lang.NonNull;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.slf4j.MDC;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

@Component
@RequiredArgsConstructor
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private static final Logger log = LoggerFactory.getLogger(JwtAuthenticationFilter.class);

    private final JwtService jwtService;
    private final UserRepository userRepository;

    @Override
    protected void doFilterInternal(
            @NonNull HttpServletRequest request,
            @NonNull HttpServletResponse response,
            @NonNull FilterChain filterChain
    ) throws ServletException, IOException {

        final String authHeader = request.getHeader("Authorization");
        final String jwt;
        final String username;

        // Capture client IP address for enterprise audit logging
        // Only trust the first IP in X-Forwarded-For to prevent spoofing
        String clientIp = request.getHeader("X-Forwarded-For");
        if (clientIp != null && !clientIp.isEmpty()) {
            clientIp = clientIp.split(",")[0].trim();
        } else {
            clientIp = request.getRemoteAddr();
        }
        MDC.put("ip", clientIp);

        if (authHeader == null || !authHeader.startsWith("Bearer ")) {
            filterChain.doFilter(request, response);
            return;
        }

        jwt = authHeader.substring(7);
        try {
            username = jwtService.extractUsername(jwt);
            if (username != null && SecurityContextHolder.getContext().getAuthentication() == null) {
                UserDetails userDetails = userRepository.findByUsername(username).orElse(null);

                if (userDetails != null && jwtService.isTokenValid(jwt, userDetails)) {
                    // Check if the account is still active
                    if (!userDetails.isEnabled()) {
                        log.warn("[SECURITY] Disabled account attempted access: user='{}', IP='{}'", username, clientIp);
                        filterChain.doFilter(request, response);
                        return;
                    }

                    UsernamePasswordAuthenticationToken authToken = new UsernamePasswordAuthenticationToken(
                            userDetails,
                            null,
                            userDetails.getAuthorities()
                    );
                    authToken.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
                    SecurityContextHolder.getContext().setAuthentication(authToken);

                    // Attach authenticated username to SLF4J MDC for structured audit logs
                    MDC.put("user", username);
                } else if (userDetails == null) {
                    log.warn("[SECURITY] JWT contains unknown user: '{}', IP='{}'", username, clientIp);
                }
            }
        } catch (io.jsonwebtoken.ExpiredJwtException e) {
            log.info("[SECURITY] Expired JWT token from IP='{}': {}", clientIp, e.getMessage());
        } catch (io.jsonwebtoken.security.SecurityException e) {
            log.warn("[SECURITY] Invalid JWT signature from IP='{}': {}", clientIp, e.getMessage());
        } catch (io.jsonwebtoken.MalformedJwtException e) {
            log.warn("[SECURITY] Malformed JWT token from IP='{}': {}", clientIp, e.getMessage());
        } catch (Exception e) {
            // Log all other JWT failures as security events for monitoring
            log.warn("[SECURITY] JWT authentication failed from IP='{}': {}", clientIp, e.getMessage());
        } finally {
            try {
                filterChain.doFilter(request, response);
            } finally {
                MDC.clear();
            }
        }
    }
}
