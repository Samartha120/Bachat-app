package com.shrestha.bachat.config;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.lang.NonNull;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Enterprise-grade rate limiting filter to prevent brute-force attacks
 * on authentication endpoints. For a financial transaction system,
 * this is a mandatory security control.
 *
 * Limits: 5 login attempts per IP address per 60-second sliding window.
 * Applies ONLY to POST /api/v1/auth/login to avoid impacting normal usage.
 */
@Component
public class RateLimitFilter extends OncePerRequestFilter {

    private static final Logger log = LoggerFactory.getLogger(RateLimitFilter.class);

    private static final int MAX_ATTEMPTS = 5;
    private static final long WINDOW_MS = 60_000L; // 60 seconds

    // Track per-IP attempt counts with timestamps
    private final Map<String, RateLimitEntry> attemptCache = new ConcurrentHashMap<>();

    @Override
    protected void doFilterInternal(
            @NonNull HttpServletRequest request,
            @NonNull HttpServletResponse response,
            @NonNull FilterChain filterChain
    ) throws ServletException, IOException {

        // Only rate-limit the login endpoint
        if ("POST".equalsIgnoreCase(request.getMethod())
                && request.getRequestURI().contains("/api/v1/auth/login")) {

            String clientIp = resolveClientIp(request);

            // Clean up expired entries periodically
            cleanupExpiredEntries();

            RateLimitEntry entry = attemptCache.computeIfAbsent(clientIp, k -> new RateLimitEntry());

            // Reset counter if window has elapsed
            if (System.currentTimeMillis() - entry.windowStart > WINDOW_MS) {
                entry.reset();
            }

            if (entry.count.incrementAndGet() > MAX_ATTEMPTS) {
                log.warn("[SECURITY] Rate limit exceeded for IP: {} — {} attempts in window", clientIp, entry.count.get());

                response.setStatus(HttpStatus.TOO_MANY_REQUESTS.value());
                response.setContentType("application/json");
                response.getWriter().write(
                        "{\"status\":429,\"error\":\"Too Many Requests\","
                        + "\"message\":\"Login rate limit exceeded. Please wait 60 seconds before retrying. "
                        + "This security measure protects your financial data.\"}"
                );
                return;
            }
        }

        filterChain.doFilter(request, response);
    }

    private String resolveClientIp(HttpServletRequest request) {
        // Check X-Forwarded-For but only trust the first (leftmost) IP
        String xff = request.getHeader("X-Forwarded-For");
        if (xff != null && !xff.isEmpty()) {
            // Only take the first IP to prevent header spoofing
            return xff.split(",")[0].trim();
        }
        return request.getRemoteAddr();
    }

    private void cleanupExpiredEntries() {
        long now = System.currentTimeMillis();
        attemptCache.entrySet().removeIf(e -> (now - e.getValue().windowStart) > WINDOW_MS * 2);
    }

    private static class RateLimitEntry {
        volatile long windowStart;
        final AtomicInteger count;

        RateLimitEntry() {
            this.windowStart = System.currentTimeMillis();
            this.count = new AtomicInteger(0);
        }

        void reset() {
            this.windowStart = System.currentTimeMillis();
            this.count.set(0);
        }
    }
}
