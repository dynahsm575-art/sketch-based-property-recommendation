// 3D Scene Constants
export const SCALE = 0.05;
export const WALL_HEIGHT = 3;
export const WALL_THICKNESS = 0.15; // 15cm thick walls
export const WALK_SPEED = 0.12; // Increased walking speed for better door traversal
export const HUMAN_HEIGHT = 1.6;
export const BASEBOARD_HEIGHT = 0.12;
export const WALL_CAP_HEIGHT = 0.08;
export const DOOR_PROXIMITY = 1.5; // Distance at which doors fully open (1.5 meters)
export const DOOR_FEEDBACK_RADIUS = 1.7; // Distance at which door handle starts responding
export const DOOR_GUIDE_RADIUS = 3.5; // Distance at which camera guidance kicks in
export const COLLISION_RADIUS = 0.0; // Point collision — zero radius for maximum door clearance
export const CAMERA_FOV = 75; // Professional architectural perspective
export const DOOR_WIDTH = 0.9;
export const DOOR_HEIGHT = 2.2;

export type LightingMode = 'day' | 'night';
