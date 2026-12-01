package com.shrestha.bachat.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PinResetRequest {
    @NotBlank(message = "Username or email is required")
    private String username;

    @NotBlank(message = "Account password is required for identity verification")
    private String password;

    @NotBlank(message = "New PIN is required")
    @Size(min = 4, max = 6, message = "Security PIN must be between 4 and 6 digits")
    private String newPin;
}

