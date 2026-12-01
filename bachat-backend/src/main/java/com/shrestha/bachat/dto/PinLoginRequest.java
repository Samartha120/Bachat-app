package com.shrestha.bachat.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PinLoginRequest {
    @NotBlank(message = "Username or email is required")
    private String username;

    @NotBlank(message = "Security PIN is required")
    private String pin;
}

