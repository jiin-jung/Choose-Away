package com.chooseaway.global.config;

import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class OpenApiConfig {

    @Bean
    public OpenAPI chooseAwayOpenApi() {
        return new OpenAPI()
                .info(new Info()
                        .title("Choose Away API")
                        .description("Choose Away: 선택의 표류기 백엔드 API")
                        .version("v0.2"));
    }
}
