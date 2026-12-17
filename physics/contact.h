#pragma once
#ifdef __cplusplus
extern "C" {
#endif

// Track-aligned separation and signed change in longitudinal speed (SI).
typedef struct {
  double depth, side, front, player_delta, rival_delta, severity, share;
} Contact;

int car_contact(Contact *out, double dx, double dz, double yaw,
                double other_yaw, double vx, double speed, double other_vx,
                double other_speed, double mass, double other_mass);
#ifdef __cplusplus
}
#endif
