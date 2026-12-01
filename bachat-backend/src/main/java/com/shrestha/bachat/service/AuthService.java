package com.shrestha.bachat.service;

import com.shrestha.bachat.config.JwtService;
import com.shrestha.bachat.dto.*;
import com.shrestha.bachat.model.RefreshToken;
import com.shrestha.bachat.model.Role;
import com.shrestha.bachat.model.User;
import com.shrestha.bachat.repository.RefreshTokenRepository;
import com.shrestha.bachat.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.DisabledException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.Base64;
import java.util.Map;

@Service
@RequiredArgsConstructor
@SuppressWarnings("null")
public class AuthService {

    private static final Logger log = LoggerFactory.getLogger(AuthService.class);

    private final UserRepository userRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final AuthenticationManager authenticationManager;
    private final JwtService jwtService;
    private final AuditLogService auditLogService;
    private final PasswordEncoder passwordEncoder;

    @Value("${app.company.name:Shrestha Services}")
    private String companyName;

    private static final int MAX_PIN_ATTEMPTS = 5;
    private static final int LOCKOUT_MINUTES = 15;
    private static final int REFRESH_TOKEN_DAYS = 30;
    private static final String PIN_REGEX = "^[0-9]{4,6}$";

    @Transactional
    public AuthResponse authenticate(AuthRequest request) {
        if (request == null || request.getUsername() == null || request.getUsername().isBlank()
                || request.getPassword() == null || request.getPassword().isBlank()) {
            throw new BadCredentialsException("Corporate email/ID and security password are required.");
        }

        String cleanUsername = request.getUsername().trim().toLowerCase();

        try {
            authenticationManager.authenticate(
                    new UsernamePasswordAuthenticationToken(cleanUsername, request.getPassword())
            );
        } catch (DisabledException e) {
            throw new BadCredentialsException("Account is deactivated. Contact office administrator.");
        } catch (BadCredentialsException e) {
            throw new BadCredentialsException("Invalid username or password.");
        }

        User user = userRepository.findByUsernameIgnoreCase(cleanUsername)
                .orElseThrow(() -> new UsernameNotFoundException("User not found: " + cleanUsername));

        if (!user.isEnabled()) {
            throw new BadCredentialsException("Account is deactivated. Contact office administrator.");
        }

        // Reset failed PIN attempts and clear lockouts on successful password authentication
        if (user.getFailedPinAttempts() > 0 || user.getPinLockedUntil() != null) {
            user.setFailedPinAttempts(0);
            user.setPinLockedUntil(null);
            userRepository.save(user);
        }

        String token = jwtService.generateToken(user);
        String refreshToken = createAndSaveRefreshToken(user);

        auditLogService.recordAction(
                user.getUsername(),
                "USER_LOGIN",
                "User#" + user.getId(),
                "User logged in successfully via credentials with role " + user.getRole()
        );

        return buildAuthResponse(user, token, refreshToken);
    }

    @Transactional(noRollbackFor = BadCredentialsException.class)
    public AuthResponse authenticateWithPin(PinLoginRequest request) {
        if (request == null || request.getUsername() == null || request.getUsername().isBlank()
                || request.getPin() == null || request.getPin().isBlank()) {
            throw new BadCredentialsException("Corporate email and security PIN are required.");
        }

        String cleanUsername = request.getUsername().trim().toLowerCase();
        String pin = request.getPin().trim();

        if (!pin.matches(PIN_REGEX)) {
            throw new BadCredentialsException("Security PIN must be 4 to 6 numeric digits.");
        }

        User user = userRepository.findByUsernameIgnoreCase(cleanUsername)
                .orElseThrow(() -> new BadCredentialsException("Invalid username or security PIN."));

        if (!user.isEnabled()) {
            throw new BadCredentialsException("Account is deactivated. Contact office administrator.");
        }

        // Check if PIN lockout is active or has expired
        if (user.getPinLockedUntil() != null) {
            if (user.getPinLockedUntil().isAfter(LocalDateTime.now())) {
                long remainingMinutes = java.time.Duration.between(LocalDateTime.now(), user.getPinLockedUntil()).toMinutes() + 1;
                throw new BadCredentialsException("Account locked due to too many failed PIN attempts. Please retry in " + remainingMinutes + " minutes, or log in with your corporate password.");
            } else {
                // Lockout period has elapsed — clear the lock and reset attempt counter
                user.setFailedPinAttempts(0);
                user.setPinLockedUntil(null);
                userRepository.save(user);
            }
        }

        if (user.getSecurityPin() == null || user.getSecurityPin().isBlank()) {
            throw new BadCredentialsException("No security PIN configured for this account. Please sign in with password to set up your PIN.");
        }

        if (!passwordEncoder.matches(pin, user.getSecurityPin())) {
            int newAttempts = user.getFailedPinAttempts() + 1;
            user.setFailedPinAttempts(newAttempts);

            if (newAttempts >= MAX_PIN_ATTEMPTS) {
                user.setPinLockedUntil(LocalDateTime.now().plusMinutes(LOCKOUT_MINUTES));
                userRepository.save(user);
                auditLogService.recordAction(
                        user.getUsername(),
                        "PIN_LOCKOUT",
                        "User#" + user.getId(),
                        "Account locked for 15 minutes due to 5 consecutive failed PIN attempts"
                );
                throw new BadCredentialsException("Too many failed PIN attempts. Account locked for 15 minutes. You can unlock immediately using your corporate password.");
            }

            userRepository.save(user);
            auditLogService.recordAction(
                    user.getUsername(),
                    "PIN_FAILED",
                    "User#" + user.getId(),
                    "Failed PIN attempt (" + newAttempts + "/" + MAX_PIN_ATTEMPTS + ")"
            );

            int remaining = MAX_PIN_ATTEMPTS - newAttempts;
            throw new BadCredentialsException("Invalid security PIN. " + remaining + " attempts remaining before temporary lockout.");
        }

        // Successful PIN login: reset counters
        user.setFailedPinAttempts(0);
        user.setPinLockedUntil(null);
        userRepository.save(user);

        String token = jwtService.generateToken(user);
        String refreshToken = createAndSaveRefreshToken(user);

        auditLogService.recordAction(
                user.getUsername(),
                "PIN_LOGIN",
                "User#" + user.getId(),
                "User authenticated successfully via security PIN"
        );

        return buildAuthResponse(user, token, refreshToken);
    }

    @Transactional
    public AuthResponse changePin(String currentUsername, PinChangeRequest request) {
        if (request == null || request.getNewPin() == null || request.getNewPin().isBlank()) {
            throw new IllegalArgumentException("New security PIN is required.");
        }

        String cleanUsername = currentUsername != null ? currentUsername.trim().toLowerCase() : "";
        User user = userRepository.findByUsernameIgnoreCase(cleanUsername)
                .orElseThrow(() -> new UsernameNotFoundException("User not found: " + currentUsername));

        if (!user.isEnabled()) {
            throw new BadCredentialsException("Account is deactivated. Contact office administrator.");
        }

        String newPin = request.getNewPin().trim();
        if (!newPin.matches(PIN_REGEX)) {
            throw new IllegalArgumentException("Security PIN must be 4 to 6 numeric digits.");
        }

        boolean hasExistingPin = user.getSecurityPin() != null && !user.getSecurityPin().isBlank();
        if (hasExistingPin) {
            if (request.getOldPin() == null || request.getOldPin().isBlank()) {
                throw new BadCredentialsException("Current security PIN is required to change your PIN.");
            }
            if (!passwordEncoder.matches(request.getOldPin().trim(), user.getSecurityPin())) {
                throw new BadCredentialsException("Current security PIN does not match.");
            }
        }

        user.setSecurityPin(passwordEncoder.encode(newPin));
        user.setFailedPinAttempts(0);
        user.setPinLockedUntil(null);
        user = userRepository.save(user);

        auditLogService.recordAction(
                user.getUsername(),
                "PIN_CHANGE",
                "User#" + user.getId(),
                "Security PIN successfully updated"
        );

        String token = jwtService.generateToken(user);
        String refreshToken = createAndSaveRefreshToken(user);

        return buildAuthResponse(user, token, refreshToken);
    }

    @Transactional
    public AuthResponse resetPin(PinResetRequest request) {
        if (request == null || request.getUsername() == null || request.getUsername().isBlank()
                || request.getPassword() == null || request.getPassword().isBlank()
                || request.getNewPin() == null || request.getNewPin().isBlank()) {
            throw new BadCredentialsException("Username, password, and new PIN are all required.");
        }

        String cleanUsername = request.getUsername().trim().toLowerCase();
        User user = userRepository.findByUsernameIgnoreCase(cleanUsername)
                .orElseThrow(() -> new BadCredentialsException("Identity verification failed. Invalid credentials."));

        if (!user.isEnabled()) {
            throw new BadCredentialsException("Account is deactivated. Contact office administrator.");
        }

        if (!passwordEncoder.matches(request.getPassword(), user.getPassword())) {
            throw new BadCredentialsException("Incorrect account password. Identity verification failed.");
        }

        String newPin = request.getNewPin().trim();
        if (!newPin.matches(PIN_REGEX)) {
            throw new IllegalArgumentException("Security PIN must be 4 to 6 numeric digits.");
        }

        user.setSecurityPin(passwordEncoder.encode(newPin));
        user.setFailedPinAttempts(0);
        user.setPinLockedUntil(null);
        user = userRepository.save(user);

        auditLogService.recordAction(
                user.getUsername(),
                "PIN_RESET",
                "User#" + user.getId(),
                "Security PIN reset using password authentication"
        );

        String token = jwtService.generateToken(user);
        String refreshToken = createAndSaveRefreshToken(user);

        return buildAuthResponse(user, token, refreshToken);
    }

    @Transactional(noRollbackFor = BadCredentialsException.class)
    public AuthResponse refreshToken(RefreshTokenRequest request) {
        if (request == null || request.getRefreshToken() == null || request.getRefreshToken().isBlank()) {
            throw new BadCredentialsException("Refresh token is required.");
        }

        RefreshToken tokenRecord = refreshTokenRepository.findByTokenHashAndRevokedFalse(request.getRefreshToken().trim())
                .orElseThrow(() -> new BadCredentialsException("Invalid or expired session. Please log in again."));

        if (tokenRecord.getExpiresAt().isBefore(LocalDateTime.now())) {
            tokenRecord.setRevoked(true);
            refreshTokenRepository.save(tokenRecord);
            throw new BadCredentialsException("Session expired. Please log in again.");
        }

        User user = tokenRecord.getUser();
        if (!user.isEnabled()) {
            throw new BadCredentialsException("User account is disabled.");
        }

        // Token rotation: Revoke old token and issue fresh one
        tokenRecord.setRevoked(true);
        refreshTokenRepository.save(tokenRecord);

        String newToken = jwtService.generateToken(user);
        String newRefreshToken = createAndSaveRefreshToken(user);

        return buildAuthResponse(user, newToken, newRefreshToken);
    }

    @Transactional
    public Map<String, String> forgotPassword(ForgotPasswordRequest request) {
        if (request == null || request.getEmail() == null || request.getEmail().isBlank()) {
            return Map.of(
                    "message", "If an active account with this email exists, a password reset code has been generated.",
                    "status", "SUCCESS"
            );
        }

        String cleanEmail = request.getEmail().trim().toLowerCase();
        userRepository.findByUsernameIgnoreCase(cleanEmail)
                .filter(User::isEnabled)
                .ifPresent(user -> {
                    String token = String.format("%06d", new SecureRandom().nextInt(1_000_000));
                    user.setResetPasswordToken(token);
                    user.setResetPasswordExpires(LocalDateTime.now().plusMinutes(30));
                    userRepository.save(user);

                    log.info("[PASSWORD_RESET] Generated 6-digit OTP for user {}: {}", user.getUsername(), token);
                    auditLogService.recordAction(
                            user.getUsername(),
                            "PASSWORD_RESET_REQUEST",
                            "User#" + user.getId(),
                            "Password reset OTP generated (expires in 30 mins)"
                    );
                });

        // Always return generic message to avoid email enumeration
        return Map.of(
                "message", "If an active account with this email exists, a password reset code has been generated.",
                "status", "SUCCESS"
        );
    }

    @Transactional
    public Map<String, String> resetPassword(ResetPasswordRequest request) {
        if (request == null || request.getToken() == null || request.getToken().isBlank()
                || request.getNewPassword() == null || request.getNewPassword().isBlank()) {
            throw new IllegalArgumentException("Reset code and new password are required.");
        }

        if (request.getNewPassword().length() < 6) {
            throw new IllegalArgumentException("Password must be at least 6 characters.");
        }

        String cleanToken = request.getToken().trim();
        User user = userRepository.findByResetPasswordToken(cleanToken)
                .filter(u -> u.getResetPasswordExpires() != null && u.getResetPasswordExpires().isAfter(LocalDateTime.now()))
                .orElseThrow(() -> new IllegalArgumentException("Invalid or expired password reset code."));

        if (!user.isEnabled()) {
            throw new BadCredentialsException("Account is deactivated. Contact office administrator.");
        }

        user.setPassword(passwordEncoder.encode(request.getNewPassword()));
        user.setResetPasswordToken(null);
        user.setResetPasswordExpires(null);
        user.setFailedPinAttempts(0);
        user.setPinLockedUntil(null);
        userRepository.save(user);

        // Revoke all existing sessions for security
        refreshTokenRepository.revokeAllUserTokens(user);

        auditLogService.recordAction(
                user.getUsername(),
                "PASSWORD_RESET_COMPLETE",
                "User#" + user.getId(),
                "Password changed via reset token. All sessions revoked."
        );

        return Map.of("message", "Password has been successfully reset. Please log in with your new password.");
    }

    @Transactional
    public AuthResponse toggleBiometric(String username, boolean enabled) {
        String cleanUsername = username != null ? username.trim().toLowerCase() : "";
        User user = userRepository.findByUsernameIgnoreCase(cleanUsername)
                .orElseThrow(() -> new UsernameNotFoundException("User not found: " + username));

        if (!user.isEnabled()) {
            throw new BadCredentialsException("Account is deactivated. Contact office administrator.");
        }

        user.setBiometricEnabled(enabled);
        user = userRepository.save(user);

        auditLogService.recordAction(
                user.getUsername(),
                "BIOMETRIC_TOGGLE",
                "User#" + user.getId(),
                "Biometric authentication " + (enabled ? "enabled" : "disabled")
        );

        String token = jwtService.generateToken(user);
        String refreshToken = createAndSaveRefreshToken(user);
        return buildAuthResponse(user, token, refreshToken);
    }

    @Transactional(readOnly = true)
    public AuthResponse getCurrentUserResponse(String username) {
        String cleanUsername = username != null ? username.trim().toLowerCase() : "";
        User user = userRepository.findByUsernameIgnoreCase(cleanUsername)
                .orElseThrow(() -> new UsernameNotFoundException("User not found: " + cleanUsername));

        return buildAuthResponse(user, null, null);
    }

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        if (request == null || request.getUsername() == null || request.getUsername().isBlank()
                || request.getPassword() == null || request.getPassword().isBlank()
                || request.getFullName() == null || request.getFullName().isBlank()) {
            throw new IllegalArgumentException("Full name, corporate email, and password are required.");
        }

        String cleanUsername = request.getUsername().trim().toLowerCase();
        if (userRepository.existsByUsernameIgnoreCase(cleanUsername)) {
            throw new IllegalArgumentException("An account with this corporate email already exists.");
        }

        if (request.getPassword().length() < 6) {
            throw new IllegalArgumentException("Password must be at least 6 characters.");
        }

        // Public self-registration always assigns ROLE_STAFF_USER to prevent privilege escalation
        Role assignedRole = Role.ROLE_STAFF_USER;

        String hashedPin = null;
        if (request.getSecurityPin() != null && !request.getSecurityPin().isBlank()) {
            String pin = request.getSecurityPin().trim();
            if (!pin.matches(PIN_REGEX)) {
                throw new IllegalArgumentException("Security PIN must be 4 to 6 numeric digits.");
            }
            hashedPin = passwordEncoder.encode(pin);
        }

        User user = User.builder()
                .username(cleanUsername)
                .password(passwordEncoder.encode(request.getPassword()))
                .securityPin(hashedPin)
                .fullName(request.getFullName().trim())
                .role(assignedRole)
                .enabled(true)
                .build();

        user = userRepository.save(user);

        auditLogService.recordAction(
                user.getUsername(),
                "USER_REGISTER",
                "User#" + user.getId(),
                "New user registered with role " + user.getRole() + (hashedPin != null ? " and security PIN" : "")
        );

        String token = jwtService.generateToken(user);
        String refreshToken = createAndSaveRefreshToken(user);

        return buildAuthResponse(user, token, refreshToken);
    }

    @Transactional
    public void logout(String username) {
        if (username != null && !username.isBlank()) {
            userRepository.findByUsernameIgnoreCase(username.trim().toLowerCase()).ifPresent(user -> {
                refreshTokenRepository.revokeAllUserTokens(user);
                auditLogService.recordAction(
                        user.getUsername(),
                        "USER_LOGOUT",
                        "User#" + user.getId(),
                        "User logged out. All refresh tokens revoked."
                );
            });
        }
    }

    private String createAndSaveRefreshToken(User user) {
        byte[] randomBytes = new byte[48];
        new SecureRandom().nextBytes(randomBytes);
        String tokenHash = Base64.getUrlEncoder().withoutPadding().encodeToString(randomBytes);

        RefreshToken refreshToken = RefreshToken.builder()
                .user(user)
                .tokenHash(tokenHash)
                .expiresAt(LocalDateTime.now().plusDays(REFRESH_TOKEN_DAYS))
                .revoked(false)
                .build();

        refreshTokenRepository.save(refreshToken);
        return tokenHash;
    }

    private AuthResponse buildAuthResponse(User user, String token, String refreshToken) {
        boolean hasPin = user.getSecurityPin() != null && !user.getSecurityPin().isBlank();
        return AuthResponse.builder()
                .token(token)
                .refreshToken(refreshToken)
                .tokenType("Bearer")
                .userId(user.getId())
                .username(user.getUsername())
                .fullName(user.getFullName())
                .role(user.getRole())
                .companyName(companyName)
                .hasPinSetup(hasPin)
                .biometricEnabled(user.isBiometricEnabled())
                .build();
    }
}
