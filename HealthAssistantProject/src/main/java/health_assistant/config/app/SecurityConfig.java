package health_assistant.config.app;

import health_assistant.config.exception.Forbidden;
import health_assistant.config.exception.Unauthorized;
import health_assistant.module.users.entity.Role;
import health_assistant.module.users.service.impl.UserDetailServiceImpl;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.AuthenticationProvider;
import org.springframework.security.authentication.dao.DaoAuthenticationProvider;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

@Configuration
@EnableWebSecurity
@EnableMethodSecurity
@RequiredArgsConstructor
public class SecurityConfig {
    private final JwtAuthenticationFilter jwtAuthFilter;
    private final UserDetailServiceImpl userDetailsService;
    private final Unauthorized unauthorized;
    private final Forbidden forbidden;

    private final String[] WHITE_LIST = {
            "/api/v1/auth/login",
            "/api/v1/auth/signup",
            "/api/v1/auth/otp/**",
            "/api/v1/auth/forgot-password",
            "/api/v1/auth/reset-password",
            "/swagger-ui/**",
            "/api-docs/**",
            "/v3/api-docs/**",
            "/api/v1/public/**",
            // WebSocket nâng cấp kết nối không mang header Authorization: xác thực JWT qua query trong handshake.
            "/ws/**",
    };

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
                .cors(Customizer.withDefaults())
                .csrf(AbstractHttpConfigurer::disable)
                .exceptionHandling(exceptionConfig ->
                        exceptionConfig.authenticationEntryPoint(unauthorized).accessDeniedHandler(forbidden)
                )
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers(WHITE_LIST).permitAll()
                        // App gọi /auth/profile khi mở lại để khôi phục phiên đăng nhập: mọi vai trò đều cần,
                        // nếu không Admin/Bác sĩ bị 403 và bị đăng xuất mỗi lần mở lại app.
                        .requestMatchers(org.springframework.http.HttpMethod.GET, "/api/v1/auth/profile").authenticated()
                        // Bác sĩ được tải lên / duyệt tài liệu chuyên môn; chỉ Admin được xoá.
                        .requestMatchers(org.springframework.http.HttpMethod.DELETE, "/api/v1/admin/knowledge/**").hasRole(Role.ROLE_ADMIN.getName())
                        .requestMatchers("/api/v1/admin/knowledge/**").hasAnyRole(Role.ROLE_ADMIN.getName(), Role.ROLE_DOCTOR.getName())
                        .requestMatchers("/api/v1/admin/exercises/**").hasAnyRole(Role.ROLE_ADMIN.getName(), Role.ROLE_DOCTOR.getName())
                        .requestMatchers("/api/v1/admin/users/**").hasRole(Role.ROLE_ADMIN.getName())
                        .requestMatchers("/api/v1/admin/diseases/**").hasAnyRole(Role.ROLE_ADMIN.getName(), Role.ROLE_DOCTOR.getName())
                        .requestMatchers("/api/v1/admin/sports/**").hasRole(Role.ROLE_ADMIN.getName())
                        .requestMatchers("/api/v1/doctor/**").hasRole(Role.ROLE_DOCTOR.getName())
                        .requestMatchers("/api/v1/admin/**").denyAll()
                        // Xem trước nguồn tham khảo của lộ trình: người dùng, bác sĩ và admin đều cần.
                        .requestMatchers("/api/v1/knowledge/**").hasAnyRole(Role.ROLE_USER.getName(), Role.ROLE_DOCTOR.getName(), Role.ROLE_ADMIN.getName())
                        // Mọi vai trò đã đăng nhập đều dùng được API chung; chỉ ADMIN / DOCTOR / USER
                        // mới gọi được (trước đây chỉ ROLE_USER, khiến Admin/Bác sĩ bị 403 ở các API này).
                        .requestMatchers("/api/v1/**").hasAnyRole(Role.ROLE_USER.getName(), Role.ROLE_DOCTOR.getName(), Role.ROLE_ADMIN.getName())
                        .anyRequest().authenticated()
                )
                .sessionManagement(session -> session
                        .sessionCreationPolicy(SessionCreationPolicy.STATELESS)
                )
                .authenticationProvider(authenticationProvider())
                .addFilterBefore(jwtAuthFilter, UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }

    @Bean
    public AuthenticationProvider authenticationProvider() {
        DaoAuthenticationProvider authProvider = new DaoAuthenticationProvider();
        authProvider.setUserDetailsService(userDetailsService);
        authProvider.setPasswordEncoder(passwordEncoder());
        return authProvider;
    }

    @Bean
    public AuthenticationManager authenticationManager(AuthenticationConfiguration config) throws Exception {
        return config.getAuthenticationManager();
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }
}
