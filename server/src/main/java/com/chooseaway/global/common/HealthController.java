package com.chooseaway.global.common;

import java.time.Instant;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/health")
public class HealthController {

    public record HealthStatus(String status, String service, Instant timestamp) {}

    @GetMapping
    public HealthStatus health() {
        return new HealthStatus("UP", "choose-away-server", Instant.now());
    }
}
