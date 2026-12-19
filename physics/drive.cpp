#include "contact.h"
#include "steering.hpp"
// World-space steering integrated in road coordinates. SI units, positive X to
// the right. Plain double records provide a shared, zero-copy ABI for the JS
// renderer.
extern "C" __attribute__((import_module("math"), import_name("sin"))) double
sine(double);
extern "C" __attribute__((import_module("math"), import_name("cos"))) double
cosine(double);
#define API(name) extern "C" __attribute__((export_name(#name)))
inline double clamp(double x, double lo, double hi) {
  return x < lo ? lo : x > hi ? hi : x;
}
inline double absval(double x) { return __builtin_fabs(x); }
inline double sign(double x) { return x < 0 ? -1 : 1; }
inline double approach(double a, double b, double rate, double dt) {
  return a + (b - a) * clamp(rate * dt, 0, 1);
}
inline double decay(double x, double dt) { return x > dt ? x - dt : 0; }

struct Driver {
  double s, x, v, vx, steer, yaw, roll, pitch, accel, gear, rpm, shift, charge,
      time, rank, boost, drift, driftMetres, picked, hit, flash, boostLocked,
      slip, force, integrity, crash, crashes, shield, spin, impactSide,
      impactFront, impacts, started, angle, rate, travel, coins, chain,
      lastKind, lastPickup, nearMiss, boostTime, braking, sector, cleanDistance,
      bestClean, wall, takedowns, koTimer, victim, nextItem, nextRamp, lift,
      vertical, flying, incline, jumps, landing, airTime, slideTime;
};
struct Opponent {
  double s, x, v, base, top, contact, offset, vx, yaw, spin, stun, passed, mass,
      tumble, recovery, nextRamp, lift, vertical, flying, incline, drive, grip,
      goal, pace, think, draft, cooldown, boost, boostTime, braking;
};
struct Item {
  double s, x, kind, used;
};
struct Ramp {
  double s, x, width, run, rise, launch;
};
// 30 km at minimum 345 m ramp and 96 m bottle spacing, plus headroom.
constexpr int maxRamps = 96;
static Ramp decks[maxRamps];
API(ramps) Ramp *ramps() { return decks; }
API(rampCapacity) int rampCapacity() { return maxRamps; }
struct Spec {
  double mass, top, drive, grip, brakes, rpm, finish, surface, level, rampCount,
      boostBurn, boostPower, driftCharge, brakeCharge, damageScale, koCharge;
};
struct Sample {
  double heading, invArc, gradient;
};
static Driver driver;
static Opponent bots[4];
// One sample every two metres, with room for the rival lookahead.
constexpr int maxItems = 320, maxSamples = 15104;
static Item items[maxItems];
API(itemCapacity) int itemCapacity() { return maxItems; }
API(sampleCapacity) int sampleCapacity() { return maxSamples; }
static Spec spec;
static Sample road[maxSamples];
API(state) Driver *state() { return &driver; }
API(opponents) Opponent *opponents() { return bots; }
API(pickups) Item *pickups() { return items; }
API(config) Spec *config() { return &spec; }
API(samples) Sample *samples() { return road; }
static Sample at(double s) {
  const double u = clamp(s * .5, 0, maxSamples - 2);
  int i = int(u);
  const auto &a = road[i], &b = road[i + 1];
  const double f = u - i;
  return {a.heading + (b.heading - a.heading) * f,
          a.invArc + (b.invArc - a.invArc) * f,
          a.gradient + (b.gradient - a.gradient) * f};
}
// Per-vehicle vertical dynamics. Ground height is measured relative to the
// graded road. Integrate the launch at the crossing, even between render
// frames.
template <typename Vehicle>
static bool jump(Vehicle &car, double dt, double prev) {
  if (car.flying) {
    constexpr double gravity = 17.5;
    car.lift += car.vertical * dt - .5 * gravity * dt * dt;
    car.vertical -= gravity * dt;
    car.incline =
        approach(car.incline, clamp(car.vertical * .019, -.16, .21), 9, dt);
    if (car.lift > 0)
      return false;
    car.flying = car.vertical = car.lift = car.incline = 0;
    return true;
  }
  const double previousLift = car.lift;
  car.lift = car.incline = 0;
  while (car.nextRamp < spec.rampCount) {
    const auto &deck = decks[int(car.nextRamp)];
    const double start = deck.s - deck.run;
    if (car.s < start)
      break;
    const bool aligned = absval(car.x - deck.x) <= deck.width * .5;
    // Falling off an edge must not snap the car to ground level or
    // award a second launch when it steers back over the same deck.
    if (previousLift > 0 && !aligned && prev < deck.s) {
      car.nextRamp++;
      car.lift = previousLift;
      car.vertical = 0;
      car.flying = 1;
      break;
    }
    if (car.s >= deck.s) {
      car.nextRamp++;
      if (prev < deck.s && previousLift > 0 && aligned) {
        car.lift = deck.rise;
        car.vertical = clamp(car.v * .15, 0, deck.launch);
        car.incline = deck.rise * 1.6 / deck.run;
        car.flying = 1;
        break;
      }
      continue;
    }
    if (aligned) {
      const double t = (car.s - start) / deck.run;
      car.lift = deck.rise * t * (.4 + .6 * t);
      car.incline = deck.rise * (.4 + 1.2 * t) / deck.run;
    }
    break;
  }
  return false;
}
static void impact(double force, double side, double front) {
  auto &d = driver;
  if (d.shield > 0 || d.crash > 0 || force < 1.3 ||
      (d.hit > 0 && force < d.force + 4))
    return;
  d.impacts++;
  d.force = force;
  d.impactSide = side;
  d.impactFront = front;
  d.hit = .32 + clamp(force * .009, 0, .38);
  d.cleanDistance = 0;
  d.chain = 0;
  const double damage = clamp((force - 1) * 1.95 * 1500 / spec.mass, 2, 86);
  d.integrity = clamp(d.integrity - damage * spec.damageScale, 0, 100);
  d.charge = clamp(d.charge - damage * .4, 0, 100);
  if (force > 19 || d.integrity <= 0) {
    d.crash = 1.62;
    d.crashes++;
    d.spin = side;
    d.v *= .46;
    d.boost = 0;
    d.drift = d.slideTime = 0;
    d.rate = 0;
  } else {
    d.angle = clamp(d.angle - side * force * .007, -.63, .63);
    d.rate -= side * force * .034;
  }
}
static void recover() {
  auto &d = driver;
  d.lift = d.vertical = d.flying = d.incline = d.airTime = d.landing = 0;
  d.v = d.vx = d.angle = d.steer = d.rate = d.yaw = d.spin = d.pitch = d.roll =
      d.slip = d.slideTime = 0;
  d.gear = 1;
  d.rpm = 940;
  d.accel = d.shift = d.boostTime = d.braking = d.wall = 0;
  d.x = 0;
  d.integrity = 100;
  d.shield = 2;
  d.started = 0;
}
static void dynamics(double dt, double steer, bool gas, bool brake, bool hand,
                     bool nitro, double sensitivity, double stability,
                     bool tilt) {
  auto &d = driver;
  const auto start = at(d.s);
  const double grip = spec.surface * spec.grip;
  if (d.crash > 0) {
    d.crash = decay(d.crash, dt);
    d.v = decay(d.v, 26 * dt);
    d.vx = approach(d.vx, 0, 6, dt);
    d.x = clamp(d.x + d.vx * dt, -8.4, 8.4);
    const double prev = d.s;
    d.s = clamp(d.s + d.v * start.invArc * dt, 0, spec.finish - .1);
    if (d.lift > 0)
      jump(d, dt, prev);
    d.rpm = approach(d.rpm, 940, 4, dt);
    if (!d.crash)
      recover();
    return;
  }
  d.shield = decay(d.shield, dt);
  d.shift = decay(d.shift, dt);
  d.braking = brake;
  if (gas && !brake)
    d.started = 1;
  if (!d.started)
    return;
  const double speed = d.v;
  d.steer = steering::rack(d.steer, steer, spec.mass, tilt, dt);
  // Brake and steer to break rear traction. A tap carries momentum after
  // release. Opposite lock, low speed and takeoff end the slide.
  const bool counter = d.slip * d.steer < -.015;
  if (d.flying || d.lift > .06 || speed < 10 || counter || nitro)
    d.slideTime = 0;
  else if (brake && speed > 15 && absval(d.steer) > .14)
    d.slideTime = .39 + .24 * clamp(1.1 - grip, 0, .5);
  else
    d.slideTime = decay(d.slideTime, dt);
  const bool sliding = d.slideTime > 0;
  d.drift = sliding || (!d.flying && hand && speed > 15 && !brake &&
                        (absval(d.steer) > .06 || absval(d.slip) > .05));
  if (d.charge >= 8)
    d.boostLocked = 0;
  d.boost = nitro && !d.wall && !brake && speed >= 5 && !d.boostLocked &&
            d.charge > 0;
  d.boostTime = d.boost ? d.boostTime + dt : 0;
  const double ratios[] = {.207, .339, .488, .648, .81, 1.028};
  double fraction = speed / spec.top;
  int gear = int(d.gear);
  if (!d.shift) {
    if (gear < 6 && fraction > ratios[gear - 1] * .97) {
      gear++;
      d.shift = .13;
    } else if (gear > 1 && fraction < ratios[gear - 2] * .81) {
      gear--;
      d.shift = .09;
    }
  }
  d.gear = gear;
  d.rpm = approach(
      d.rpm,
      clamp(fraction * spec.rpm / ratios[gear - 1], gas ? 1620 : 920, spec.rpm),
      19, dt);
  double engine = spec.drive * (1 - .37 * fraction) *
                  (.93 + .07 * sine(3.14159 * d.rpm / spec.rpm)) *
                  (d.shift ? .38 : 1);
  engine *= .84 + .16 * d.integrity / 100;
  const double traction =
      (gas || d.boost) && !brake ? clamp(engine, 0, 18.2 * grip) : 0;
  double resist = (spec.drive * .59 - .26) * fraction * fraction + .26 +
                  9.81 * start.gradient;
  resist += brake            ? spec.brakes * grip * (sliding ? .74 : 1)
            : gas || d.boost ? 0
                             : 4.2;
  d.accel = d.flying
                ? (d.boost ? 10 : -1.5)
                : traction + (d.boost ? spec.boostPower : 0) - resist - (d.drift ? 4.6 : 0);
  d.v = clamp(speed + d.accel * dt, 0, spec.top + 28);
  d.charge = clamp(d.charge + dt * (d.boost   ? -spec.boostBurn
                                    : d.drift ? spec.driftCharge
                                    : brake && !d.flying && speed > 25 && spec.brakeCharge ? spec.brakeCharge
                                    : d.v > 0 ? .8
                                              : 0),
                   0, 100);
  if (!d.charge)
    d.boostLocked = 1;
  // Steering only comes from input. Stability alters yaw damping, not road
  // following.
  // Aerodynamic load adds tyre grip at racing speed.
  const double downforce = 1 + clamp(.000017 * d.v * d.v, 0, .22);
  const double maxRate =
      downforce * clamp(d.v * .104, 0, 1.26) / (1 + .011 * d.v);
  const double target = (d.flying ? .74 : 1) * d.steer * sensitivity * maxRate *
                        grip *
                        (sliding   ? 1.21
                         : d.drift ? 1.31
                         : brake   ? .79
                                   : 1);
  d.rate = steering::turn(d.rate, target, grip, stability, tilt, d.drift, dt);
  if (!d.v)
    d.rate = 0;
  const double delta = d.rate * dt;
  d.angle = clamp(d.angle + delta, -1.23, 1.23);
  // Travel direction is distinct from chassis yaw. The rear steps out
  // without sending the car backwards across its lane at drift entry.
  const double rearGrip = clamp(1.18 - .21 * grip, .89, 1.09);
  const double slipTarget = sliding ? clamp(d.steer * .53 * rearGrip, -.56, .56)
                            : d.drift ? d.steer * .34
                                      : d.rate * (1.1 - grip) * .085;
  d.slip = approach(d.slip, slipTarget,
                    (counter   ? 20
                     : sliding ? 9
                     : d.drift ? 6
                               : 9 + 6 * stability) *
                        grip,
                    dt);
  const double path = d.angle;
  d.vx = sine(path) * d.v;
  const double ds = cosine(path) * d.v * dt * start.invArc;
  const double prev = d.s;
  d.s += ds;
  d.x += d.vx * dt;
  d.landing = decay(d.landing, dt);
  const bool landed = jump(d, dt, prev);
  if (d.flying)
    d.airTime += dt;
  if (landed || (!d.flying && d.airTime)) {
    if (landed && d.airTime > .62) {
      d.landing = .74;
      d.jumps++;
      d.charge = clamp(d.charge + 12, 0, 100);
      d.coins += 50;
    }
    d.airTime = 0;
  }
  // Remove the road's change in heading to preserve inertial direction.
  d.angle += at(d.s).heading - start.heading;
  d.pitch = approach(
      d.pitch, clamp((d.v > 0 ? d.accel : 0) * .0017, -.042, .032), 7, dt);
  d.roll = approach(d.roll, clamp(d.v * d.rate * .0019, -.078, .078), 8, dt);
  d.travel += d.v * dt;
  d.cleanDistance += d.v * dt;
  if (d.cleanDistance > d.bestClean)
    d.bestClean = d.cleanDistance;
  if (d.drift && absval(d.slip) > .054 && !d.hit && !d.wall && !d.flying)
    d.driftMetres += d.v * dt;
  // A rail blocks lateral speed but cannot steer the front wheels. Continued
  // contact dissipates energy as friction until the driver points away.
  const double previous_wall = d.wall;
  d.wall = 0;
  if (absval(d.x) >= 9.2) {
    double side = sign(d.x), normal = absval(d.vx);
    d.x = side * 9.2;
    if (d.vx * side > 0 && d.lift < .9) {
      if (previous_wall != side) {
        d.v = clamp(d.v - normal * .58, 0, d.v);
        const double angle = d.angle, rate = d.rate;
        impact(normal, side, 0);
        if (!d.crash) {
          d.angle = angle;
          d.rate = rate;
        }
      }
      if (!d.crash) {
        d.wall = side;
        d.v = decay(d.v, dt * (.6 * d.v + normal * .68));
        d.vx = 0;
        d.boost = 0;
      }
    }
  }
  d.yaw = d.angle + d.slip;
}
// A committed ram carries the rival off its racing line. Damaged vehicles
// have no collision volume until they have settled and can merge safely.
static void knockOut(Opponent &b, int index, const Contact &c) {
  auto &d = driver;
  const double dir = absval(b.x) > 6.2 ? -sign(b.x) : c.side;
  b.stun = 2.10;
  b.boost = b.braking = b.think = 0;
  b.spin = dir;
  b.tumble = d.boost || c.severity > 21;
  b.vx = dir * (b.tumble ? 13 : 9);
  b.v = d.v * (b.tumble ? 1.06 : 1.02);
  b.passed = 1;
  b.contact = 2.85;
  d.v *= d.boost ? .985 : .935;
  d.rate *= .48;
  d.charge = clamp(d.charge + spec.koCharge, 0, 100);
  d.coins += 100;
  d.takedowns++;
  d.victim = index;
  d.koTimer = 1.18;
}
static void spinOut(Opponent &b, double dt, double invArc) {
  b.stun = decay(b.stun, dt);
  b.v = decay(b.v, dt * (b.stun > 1.82 ? 9 : 68));
  b.s = clamp(b.s + b.v * dt * invArc, 0, spec.finish - .2);
  b.x += b.vx * dt;
  b.vx = approach(b.vx, 0, 1.45, dt);
  if (absval(b.x) > 8.5) {
    b.x = sign(b.x) * 8.5;
    b.vx *= -.41;
  }
  b.yaw *= 1 - 5 * dt;
  if (!b.stun) {
    b.offset = b.x - b.base;
    b.spin = b.vx = b.tumble = 0;
    b.recovery = .75;
  }
}
#include "rivals.hpp"
static void opponentsStep(double dt, int count) {
  auto &d = driver;
  for (int i = 0; i < count; i++) {
    auto &b = bots[i];
    const auto here = at(b.s);
    const double prev = b.s;
    b.contact = decay(b.contact, dt);
    if (b.stun) {
      spinOut(b, dt, here.invArc);
      jump(b, dt, prev);
      continue;
    }
    b.recovery = decay(b.recovery, dt);
    rivals::drive(b, i, count, here, dt);
    jump(b, dt, prev);
    for (int j = 0; j < i; j++) {
      auto &a = bots[j];
      if (a.stun || a.recovery || b.recovery || absval(a.lift - b.lift) > 1.3)
        continue;
      if (absval(a.s - b.s) < 4.65 && absval(a.x - b.x) < 2.14) {
        auto &rear = a.s < b.s ? a : b;
        auto &lead = a.s < b.s ? b : a;
        rear.v = clamp(rear.v, 0, lead.v * .97);
        rear.s = lead.s - 4.66;
      }
    }
    if (absval(d.lift - b.lift) > 1.3)
      continue;
    double dx = b.x - d.x, dz = b.s - d.s;
    if (!b.passed && dz < 0) {
      b.passed = 1;
      if (!d.hit && absval(dx) > 2.19 && absval(dx) < 3.27 && d.v > 26) {
        d.nearMiss = .74;
        d.charge = clamp(d.charge + 9, 0, 100);
      }
    }
    if (b.contact || d.shield || d.crash || b.s >= spec.finish || !d.started)
      continue;
    Contact contact;
    if (!car_contact(&contact, dx, dz / here.invArc, d.yaw, b.yaw, d.vx, d.v,
                     b.vx, b.v, spec.mass, b.mass))
      continue;
    const double side = contact.side, strength = contact.severity;
    const double closing = d.v - b.v;
    const double lateral = (d.vx - b.vx) * side;
    const bool ram =
        contact.front > 0 && (closing >= 14 || (d.boost && closing >= 2));
    const bool sideHit =
        !contact.front && dz > -1.8 &&
        (lateral >= 8 || (d.boost && (lateral > 1.4 || closing >= 5)));
    if (d.v >= 25 && (ram || sideHit)) {
      knockOut(b, i, contact);
      continue;
    }
    d.v = clamp(d.v + contact.player_delta, 0, spec.top + 28);
    b.v = clamp(b.v + contact.rival_delta, 0, 120);
    if (contact.front) {
      b.s += contact.front * (contact.depth + .02) * here.invArc;
    } else {
      const double nx =
          clamp(d.x - side * (contact.depth * contact.share + .02), -9.2, 9.2);
      const double push = side * (contact.depth - absval(nx - d.x) + .02);
      b.offset += push;
      b.x = clamp(b.x + push, -8.83, 8.83);
      d.x = nx;
      d.angle = -side * clamp(strength / (d.v + 4) * .58, .06, .35);
    }
    impact(strength, side, contact.front);
    d.yaw = d.angle + d.slip;
    b.contact = .45;
  }
  d.rank = 1;
  for (int i = 0; i < count; i++)
    if (!bots[i].stun && bots[i].s > d.s)
      d.rank++;
}
static void substep(double dt, double steer, int gas, int brake, int hand,
                    int boost, double sensitivity, double stability, int count,
                    int num, int tilt) {
  auto &d = driver;
  if (d.s >= spec.finish || dt <= 0)
    return;
  // Hold the grid, rivals and race clock until the player launches.
  if (!d.started && !d.time && (!gas || brake))
    return;
  const double prev = d.s;
  d.time += dt;
  d.hit = decay(d.hit, dt);
  d.flash = decay(d.flash, dt);
  d.nearMiss = decay(d.nearMiss, dt);
  d.koTimer = decay(d.koTimer, dt);
  dynamics(dt, steer, gas, brake, hand, boost, sensitivity, stability, tilt);
  opponentsStep(dt, count > 4 ? 4 : count);
  if (d.crash)
    return;
  // Items are ordered along a one-way route. Only inspect the next crossing.
  while (d.nextItem < num && d.nextItem < maxItems) {
    auto &p = items[int(d.nextItem)];
    if (p.s > d.s)
      break;
    d.nextItem++;
    if (d.lift > 1.95 || p.used || p.s < prev || p.s > d.s ||
        absval(d.x - p.x) > 1.85)
      continue;
    p.used = 1;
    d.picked++;
    d.lastKind = p.kind;
    d.flash = .83;
    d.chain = d.time - d.lastPickup < 5 ? d.chain + 1 : 1;
    d.lastPickup = d.time;
    d.coins += int((p.kind == 1 ? 25 : 10) * clamp(d.chain, 1, 4));
    d.charge = clamp(d.charge + (p.kind == 1   ? 65
                                 : p.kind == 2 ? 18
                                               : 36),
                     0, 100);
    if (p.kind == 2)
      d.integrity = clamp(d.integrity + 38, 0, 100);
  }
}

API(tick)
void tick(double dt, double steer, int gas, int brake, int hand, int boost,
          double sensitivity, double stability, int count, int num, int tilt) {
  if (!(dt > 0 && dt <= 10))
    return;
  const int n = int(__builtin_ceil(dt * 120));
  const double step = dt / n;
  for (int i = 0; i < n; i++)
    substep(step, steer, gas, brake, hand, boost, sensitivity, stability, count,
            num, tilt);
}
