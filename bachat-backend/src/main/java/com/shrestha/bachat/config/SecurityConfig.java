package com.shrestha.bachat.config;

import com.shrestha.bachat.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.AuthenticationProvider;
import org.springframework.security.authentication.dao.DaoAuthenticationProvider;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.annotation.web.configurers.HeadersConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.List;

@Configuration
@EnableWebSecurity
@EnableMethodSecurity
@RequiredArgsConstructor
public class SecurityConfig {

    private final JwtAuthenticationFilter jwtAuthFilter;
    private final RateLimitFilter rateLimitFilter;
    private final UserRepository userRepository;

    @Value("${app.security.cors.allowed-origins:http://localhost:8081,http://localhost:19006,http://localhost:3000}")
    private String allowedOrigins;

    @Value("${app.security.h2-console-enabled:false}")
    private boolean h2ConsoleEnabled;

    @Bean
    public UserDetailsService userDetailsService() {
        return username -> userRepository.findByUsernameIgnoreCase(username != null ? username.trim() : "")
                .orElseThrow(() -> new UsernameNotFoundException("User not found: " + username));
    }

    @Bean
    public AuthenticationProvider authenticationProvider() {
        DaoAuthenticationProvider authProvider = new DaoAuthenticationProvider();
        authProvider.setUserDetailsService(userDetailsService());
        authProvider.setPasswordEncoder(passwordEncoder());
        return authProvider;
    }

    @Bean
    public AuthenticationManager authenticationManager(AuthenticationConfiguration config) throws Exception {
        return config.getAuthenticationManager();
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        // BCrypt with strength 12 for financial-grade password hashing
        return new BCryptPasswordEncoder(12);
    }

    @Bean
    @SuppressWarnings("null")
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
                .cors(Customizer.withDefaults())
                .csrf(AbstractHttpConfigurer::disable)
                // Security Headers — DENY frame embedding to prevent clickjacking
                .headers(headers -> {
                    if (h2ConsoleEnabled) {
                        // Only allow SAMEORIGIN for H2 console in development
                        headers.frameOptions(HeadersConfigurer.FrameOptionsConfig::sameOrigin);
                    } else {
                        headers.frameOptions(HeadersConfigurer.FrameOptionsConfig::deny);
                    }
                })
                .authorizeHttpRequests(auth -> {
                    // Public endpoints — auth login, register, PIN login/reset, refresh, recovery
                    auth.requestMatchers(
                            "/api/v1/auth/login",
                            "/api/v1/auth/register",
                            "/api/v1/auth/pin/login",
                            "/api/v1/auth/pin/reset",
                            "/api/v1/auth/refresh",
                            "/api/v1/auth/forgot-password",
                            "/api/v1/auth/reset-password",
                            "/error"
                    ).permitAll();

                    // H2 Console — only if explicitly enabled (dev environment only)
                    if (h2ConsoleEnabled) {
                        auth.requestMatchers("/h2-console/**").hasAuthority("ROLE_OFFICE_ADMIN");
                    }

                    // /auth/me requires authentication (not public)
                    auth.requestMatchers("/api/v1/auth/me").authenticated();

                    // Strict Role-Based Access Control (RBAC)
                    // Deletions and Audit Logs require ROLE_OFFICE_ADMIN
                    auth.requestMatchers(HttpMethod.DELETE, "/api/v1/transactions/**").hasAuthority("ROLE_OFFICE_ADMIN");
                    auth.requestMatchers(HttpMethod.DELETE, "/api/v1/customers/**").hasAuthority("ROLE_OFFICE_ADMIN");
                    auth.requestMatchers("/api/v1/audit-logs/**").hasAuthority("ROLE_OFFICE_ADMIN");

                    // Transaction adjustments & entries accessible by Office Admin & Staff
                    auth.requestMatchers(HttpMethod.POST, "/api/v1/transactions/**").hasAnyAuthority("ROLE_OFFICE_ADMIN", "ROLE_STAFF_USER");
                    auth.requestMatchers(HttpMethod.PUT, "/api/v1/transactions/**").hasAnyAuthority("ROLE_OFFICE_ADMIN", "ROLE_STAFF_USER");
                    auth.requestMatchers(HttpMethod.PATCH, "/api/v1/transactions/**").hasAnyAuthority("ROLE_OFFICE_ADMIN", "ROLE_STAFF_USER");
                    auth.requestMatchers(HttpMethod.GET, "/api/v1/transactions/**").hasAnyAuthority("ROLE_OFFICE_ADMIN", "ROLE_STAFF_USER");

                    auth.requestMatchers("/api/v1/customers/**").hasAnyAuthority("ROLE_OFFICE_ADMIN", "ROLE_STAFF_USER");
                    auth.requestMatchers("/api/v1/ledger/**").hasAnyAuthority("ROLE_OFFICE_ADMIN", "ROLE_STAFF_USER");

                    auth.anyRequest().authenticated();
                })
                .sessionManagement(sess -> sess.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authenticationProvider(authenticationProvider())
                // Rate limiter runs FIRST, before JWT authentication
                .addFilterBefore(rateLimitFilter, UsernamePasswordAuthenticationFilter.class)
                .addFilterBefore(jwtAuthFilter, UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration configuration = new CorsConfiguration();

        // SECURITY FIX: Restrict CORS to known origins only
        // Wildcard * with credentials = true is a security vulnerability
        List<String> origins = List.of(allowedOrigins.split(","));
        configuration.setAllowedOrigins(origins);

        configuration.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        configuration.setAllowedHeaders(List.of(
                "Authorization", "Content-Type", "X-Requested-With",
                "Accept", "Origin", "Access-Control-Request-Method",
                "Access-Control-Request-Headers"
        ));
        configuration.setExposedHeaders(List.of("Authorization", "Content-Disposition"));
        configuration.setAllowCredentials(true);
        configuration.setMaxAge(3600L);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", configuration);
        return source;
    }
}
