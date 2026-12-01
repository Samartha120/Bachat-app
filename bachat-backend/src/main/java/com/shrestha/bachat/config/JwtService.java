package com.shrestha.bachat.config;

import com.shrestha.bachat.model.User;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;
import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.security.SecureRandom;
import java.util.Date;
import java.util.HashMap;
import java.util.Map;
import java.util.function.Function;

/**
 * Enterprise-grade JWT service for Bachat Financial Engine.
 * 
 * Security features:
 * - Cryptographically generated secret if none provided via environment
 * - Issuer and Audience claim validation (prevents token reuse across services)
 * - Short-lived tokens (2 hours for financial operations)
 * - HMAC-SHA256 signature verification
 */
@Service
public class JwtService {

    private static final Logger log = LoggerFactory.getLogger(JwtService.class);

    private static final String JWT_ISSUER = "bachat-financial-engine";
    private static final String JWT_AUDIENCE = "bachat-shrestha-services";

    @Value("${app.jwt.secret:}")
    private String configuredSecret;

    @Value("${app.jwt.expiration-ms}")
    private long jwtExpiration;

    private SecretKey signingKey;

    /**
     * On startup, derive or generate the signing key.
     * If no secret is configured (or it's the default placeholder),
     * generate a cryptographically secure random 256-bit key.
     */
    @PostConstruct
    public void init() {
        if (configuredSecret == null || configuredSecret.isBlank() || configuredSecret.equals("CHANGE_ME_IN_PRODUCTION")) {
            log.warn("[SECURITY] No JWT secret configured — generating ephemeral 256-bit key. "
                    + "Set APP_JWT_SECRET env variable for persistent sessions across restarts.");
            byte[] randomKey = new byte[32]; // 256 bits
            new SecureRandom().nextBytes(randomKey);
            this.signingKey = Keys.hmacShaKeyFor(randomKey);
        } else {
            byte[] keyBytes = Decoders.BASE64.decode(configuredSecret);
            if (keyBytes.length < 32) {
                throw new IllegalStateException(
                        "[SECURITY FATAL] JWT secret key must be at least 256 bits (32 bytes). "
                        + "Current key is only " + (keyBytes.length * 8) + " bits. "
                        + "Generate a strong key: openssl rand -base64 32"
                );
            }
            this.signingKey = Keys.hmacShaKeyFor(keyBytes);
        }
        log.info("[SECURITY] JWT signing key initialized. Token expiry: {}ms", jwtExpiration);
    }

    @SuppressWarnings("null")
    public String extractUsername(String token) {
        return extractClaim(token, Claims::getSubject);
    }

    public <T> T extractClaim(String token, Function<Claims, T> claimsResolver) {
        final Claims claims = extractAllClaims(token);
        return claimsResolver.apply(claims);
    }

    public String generateToken(User user) {
        Map<String, Object> extraClaims = new HashMap<>();
        extraClaims.put("role", user.getRole().name());
        extraClaims.put("userId", user.getId());
        extraClaims.put("fullName", user.getFullName());
        return buildToken(extraClaims, user.getUsername(), jwtExpiration);
    }

    private String buildToken(Map<String, Object> extraClaims, String subject, long expiration) {
        return Jwts.builder()
                .claims(extraClaims)
                .subject(subject)
                .issuer(JWT_ISSUER)
                .audience().add(JWT_AUDIENCE).and()
                .issuedAt(new Date(System.currentTimeMillis()))
                .expiration(new Date(System.currentTimeMillis() + expiration))
                .signWith(signingKey)
                .compact();
    }

    public boolean isTokenValid(String token, UserDetails userDetails) {
        final String username = extractUsername(token);
        return (username.equals(userDetails.getUsername())) && !isTokenExpired(token);
    }

    private boolean isTokenExpired(String token) {
        return extractExpiration(token).before(new Date());
    }

    @SuppressWarnings("null")
    private Date extractExpiration(String token) {
        return extractClaim(token, Claims::getExpiration);
    }

    private Claims extractAllClaims(String token) {
        return Jwts.parser()
                .verifyWith(signingKey)
                .requireIssuer(JWT_ISSUER)
                .requireAudience(JWT_AUDIENCE)
                .build()
                .parseSignedClaims(token)
                .getPayload();
    }
}
