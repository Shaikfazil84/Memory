import type {
  CoupleRole,
  InteractionType,
  RelationshipStats,
  RoomZone,
} from '../types';

export interface RectBounds {
  id: RoomZone;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface ObstacleBox {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface MemoryFramePlacement {
  slotIndex: number;
  room: RoomZone;
  x: number;
  y: number;
  z: number;
  rotY: number;
}

export interface SeatAnchor {
  id: string;
  label: string;
  room: RoomZone;
  x: number;
  y: number;
  z: number;
  rotY: number;
}

// Walkable floor regions for the unified open-concept Grand Hall + outdoor Balcony & Garden
export const ROOM_BOUNDS: RectBounds[] = [
  { id: 'Living Room', minX: -7.5, maxX: 7.5, minZ: -5.5, maxZ: 7.4 },
  { id: 'Memory Gallery', minX: -3.5, maxX: 7.5, minZ: -15.4, maxZ: -5.5 },
  { id: 'Bedroom', minX: 7.5, maxX: 17.4, minZ: -6.5, maxZ: 0.5 },
  { id: 'Balcony', minX: -13.4, maxX: -3.5, minZ: -13.4, maxZ: -5.5 },
  { id: 'Romantic Garden', minX: -19.4, maxX: -7.5, minZ: -4.5, maxZ: 9.4 },
  { id: 'Dance Corner', minX: 7.5, maxX: 17.4, minZ: 0.5, maxZ: 7.4 },
];

// Open threshold bridges connecting the hall zones & outdoor openings cleanly
export const DOORWAY_BRIDGES: Array<{ minX: number; maxX: number; minZ: number; maxZ: number }> = [
  // Living Hall <-> Memory Gallery (wide open hall span)
  { minX: -3.4, maxX: 7.4, minZ: -6.2, maxZ: -4.8 },
  // Living Hall <-> Balcony (wide open terrace promenade)
  { minX: -7.4, maxX: -3.6, minZ: -6.2, maxZ: -4.8 },
  // Living Hall <-> Bedroom Suite (open hall)
  { minX: 6.8, maxX: 8.2, minZ: -6.4, maxZ: 0.5 },
  // Living Hall <-> Dance Floor (open hall)
  { minX: 6.8, maxX: 8.2, minZ: 0.5, maxZ: 7.3 },
  // Bedroom Suite <-> Dance Floor (open hall across full width)
  { minX: 7.4, maxX: 17.3, minZ: 0.0, maxZ: 1.0 },
  // Living Hall <-> Romantic Garden (West garden arch)
  { minX: -8.2, maxX: -6.8, minZ: 1.8, maxZ: 5.0 },
];

// Solid furniture & feature colliders (compact enough so paths stay >= 2.2m wide)
export const HOUSE_OBSTACLES: ObstacleBox[] = [
  // Living lounge coffee table
  { id: 'coffee_table', minX: -1.8, maxX: -0.4, minZ: -0.4, maxZ: 1.6 },
  // Living lounge sofa
  { id: 'living_sofa', minX: -4.8, maxX: -3.1, minZ: -1.2, maxZ: 2.4 },
  // Living lounge low-profile island fireplace hearth
  { id: 'fireplace', minX: 3.1, maxX: 4.5, minZ: -0.6, maxZ: 1.8 },
  // Memory gallery center bench
  { id: 'gallery_bench', minX: 0.8, maxX: 3.2, minZ: -11.4, maxZ: -10.1 },
  // Bedroom king bed
  { id: 'king_bed', minX: 12.6, maxX: 16.6, minZ: -4.4, maxZ: -1.6 },
  // Romantic garden fountain basin
  { id: 'garden_fountain', minX: -15.3, maxX: -12.7, minZ: 1.2, maxZ: 3.8 },
  // Balcony bistro table
  { id: 'balcony_table', minX: -10.5, maxX: -9.3, minZ: -10.6, maxZ: -9.4 },
];

// Only exterior boundary walls between Indoor Grand Hall and Outdoor Garden/Balcony
const WALL_BARRIERS: ObstacleBox[] = [
  // West exterior wall of Hall (split by Garden arch [1.8,5.0])
  { id: 'w_west_1', minX: -8.1, maxX: -7.4, minZ: -5.8, maxZ: 1.8 },
  { id: 'w_west_2', minX: -8.1, maxX: -7.4, minZ: 5.0, maxZ: 7.6 },
  // Partition between Gallery & outdoor Balcony
  { id: 'w_gal_bal', minX: -4.1, maxX: -3.4, minZ: -15.5, maxZ: -5.8 },
];

export const SEAT_ANCHORS: SeatAnchor[] = [
  { id: 'balcony_left', label: 'Sit on Balcony', room: 'Balcony', x: -11.4, y: 0.24, z: -10.0, rotY: Math.PI / 3 },
  { id: 'balcony_right', label: 'Sit on Balcony', room: 'Balcony', x: -8.4, y: 0.24, z: -10.0, rotY: -Math.PI / 3 },
  { id: 'garden_bench', label: 'Sit on Garden Bench', room: 'Romantic Garden', x: -16.4, y: 0.26, z: -2.0, rotY: Math.PI / 4 },
];

export const SURPRISE_GIFT_POS = { x: -17.8, y: 0, z: 7.4 };

export const ROOM_TELEPORT_POINTS: Record<RoomZone, { x: number; z: number; rotY: number }> = {
  'Living Room': { x: 0, z: 4.5, rotY: Math.PI },
  'Memory Gallery': { x: 1.6, z: -8.2, rotY: Math.PI },
  'Bedroom': { x: 10.6, z: -2.5, rotY: -Math.PI / 2 },
  'Balcony': { x: -7.5, z: -8.8, rotY: Math.PI },
  'Romantic Garden': { x: -11.5, z: 3.4, rotY: Math.PI / 2 },
  'Dance Corner': { x: 12.2, z: 4.2, rotY: -Math.PI / 2 },
};

// Exactly 20 LARGE Memory Frames distributed cleanly around the unified Grand Hall perimeter walls
export const MEMORY_FRAME_PLACEMENTS: MemoryFramePlacement[] = [
  // Gallery West Wall (Slots 1-3, spaced 2.9m apart)
  { slotIndex: 1, room: 'Memory Gallery', x: -3.65, y: 2.28, z: -7.6, rotY: Math.PI / 2 },
  { slotIndex: 2, room: 'Memory Gallery', x: -3.65, y: 2.28, z: -10.5, rotY: Math.PI / 2 },
  { slotIndex: 3, room: 'Memory Gallery', x: -3.65, y: 2.28, z: -13.4, rotY: Math.PI / 2 },
  // Gallery North Wall (Slots 4-7, spaced 2.7m apart)
  { slotIndex: 4, room: 'Memory Gallery', x: -2.0, y: 2.28, z: -15.75, rotY: 0 },
  { slotIndex: 5, room: 'Memory Gallery', x: 0.7, y: 2.28, z: -15.75, rotY: 0 },
  { slotIndex: 6, room: 'Memory Gallery', x: 3.4, y: 2.28, z: -15.75, rotY: 0 },
  { slotIndex: 7, room: 'Memory Gallery', x: 6.1, y: 2.28, z: -15.75, rotY: 0 },
  // Gallery East Wall (Slots 8-10, spaced 2.7m apart)
  { slotIndex: 8, room: 'Memory Gallery', x: 7.65, y: 2.28, z: -14.1, rotY: -Math.PI / 2 },
  { slotIndex: 9, room: 'Memory Gallery', x: 7.65, y: 2.28, z: -11.4, rotY: -Math.PI / 2 },
  { slotIndex: 10, room: 'Memory Gallery', x: 7.65, y: 2.28, z: -8.7, rotY: -Math.PI / 2 },
  // Bedroom North Wall (Slots 11-13, spaced 3.0m apart)
  { slotIndex: 11, room: 'Bedroom', x: 9.6, y: 2.28, z: -6.75, rotY: 0 },
  { slotIndex: 12, room: 'Bedroom', x: 12.6, y: 2.28, z: -6.75, rotY: 0 },
  { slotIndex: 13, room: 'Bedroom', x: 15.6, y: 2.28, z: -6.75, rotY: 0 },
  // Bedroom East Feature Wall between windows (Slot 14)
  { slotIndex: 14, room: 'Bedroom', x: 17.65, y: 2.28, z: -3.15, rotY: -Math.PI / 2 },
  // Grand Hall South Wall East of Love Doors (Slots 15-18, spaced 3.2m apart)
  { slotIndex: 15, room: 'Living Room', x: 3.6, y: 2.28, z: 7.65, rotY: Math.PI },
  { slotIndex: 16, room: 'Living Room', x: 6.8, y: 2.28, z: 7.65, rotY: Math.PI },
  { slotIndex: 17, room: 'Dance Corner', x: 10.0, y: 2.28, z: 7.65, rotY: Math.PI },
  { slotIndex: 18, room: 'Dance Corner', x: 13.4, y: 2.28, z: 7.65, rotY: Math.PI },
  // Living Hall West Wall (Slots 19-20, spaced 3.2m apart)
  { slotIndex: 19, room: 'Living Room', x: -7.65, y: 2.28, z: -3.8, rotY: Math.PI / 2 },
  { slotIndex: 20, room: 'Living Room', x: -7.65, y: 2.28, z: -0.6, rotY: Math.PI / 2 },
];

export function isPointInsideWalkableWorld(x: number, z: number, radius = 0.35): boolean {
  const inRoom = ROOM_BOUNDS.some(
    (r) => x >= r.minX + radius && x <= r.maxX - radius && z >= r.minZ + radius && z <= r.maxZ - radius,
  );
  const inDoor = DOORWAY_BRIDGES.some(
    (d) => x >= d.minX + radius * 0.5 && x <= d.maxX - radius * 0.5 && z >= d.minZ && z <= d.maxZ,
  );
  if (!inRoom && !inDoor) return false;

  for (const box of HOUSE_OBSTACLES) {
    if (
      x > box.minX - radius &&
      x < box.maxX + radius &&
      z > box.minZ - radius &&
      z < box.maxZ + radius
    ) {
      return false;
    }
  }

  // Wall barriers do not block inside doorway bridges
  if (!inDoor) {
    for (const wall of WALL_BARRIERS) {
      if (
        x > wall.minX - radius &&
        x < wall.maxX + radius &&
        z > wall.minZ - radius &&
        z < wall.maxZ + radius
      ) {
        return false;
      }
    }
  }

  return true;
}

export function resolveAvatarMovement(
  curX: number,
  curZ: number,
  nextX: number,
  nextZ: number,
): { x: number; z: number } {
  if (isPointInsideWalkableWorld(nextX, nextZ)) {
    return { x: nextX, z: nextZ };
  }
  // Axis sliding so avatars glide smoothly along walls and doorframes
  if (isPointInsideWalkableWorld(nextX, curZ)) {
    return { x: nextX, z: curZ };
  }
  if (isPointInsideWalkableWorld(curX, nextZ)) {
    return { x: curX, z: nextZ };
  }
  return { x: curX, z: curZ };
}

export function detectRoomZone(x: number, z: number): RoomZone {
  for (const room of ROOM_BOUNDS) {
    if (x >= room.minX && x <= room.maxX && z >= room.minZ && z <= room.maxZ) {
      return room.id;
    }
  }
  return 'Living Room';
}

export function distance2D(ax: number, az: number, bx: number, bz: number): number {
  return Math.hypot(ax - bx, az - bz);
}

export const INTERACTION_MAX_DISTANCE = 3.2;

export function getDefaultPartnerSpot(role: CoupleRole): {
  x: number;
  y: number;
  z: number;
  rotY: number;
} {
  return role === 'boyfriend'
    ? { x: 0.1, y: 0, z: 0.0, rotY: 0 }
    : { x: 1.2, y: 0, z: 0.2, rotY: 0 };
}

export function arePlayersInInteractionRange(
  a: { x: number; z: number },
  b: { x: number; z: number },
): boolean {
  return distance2D(a.x, a.z, b.x, b.z) <= INTERACTION_MAX_DISTANCE;
}

export function areBothOnBalcony(
  a: { x: number; z: number },
  b: { x: number; z: number },
): boolean {
  return detectRoomZone(a.x, a.z) === 'Balcony' && detectRoomZone(b.x, b.z) === 'Balcony';
}

export function formatInteractionBanner(
  interactionType: InteractionType,
  initiatorRole: CoupleRole,
  initiatorName: string,
): string {
  switch (interactionType) {
    case 'kiss':
      return initiatorRole === 'girlfriend'
        ? 'She stole a kiss! ❤️'
        : 'He stole a kiss! ❤️';
    case 'hug':
      return `${initiatorName} wrapped you in a warm hug ❤️`;
    case 'dance':
      return `${initiatorName} & you shared a slow dance ✨`;
    case 'hold_hands':
      return `Walking hand in hand with ${initiatorName} ❤️`;
    case 'wave':
      return `${initiatorName} waved at you!`;
  }
}

export function computeUpdatedStats(
  current: RelationshipStats,
  interactionType: InteractionType,
  initiatorRole: CoupleRole,
): RelationshipStats {
  const next = { ...current };
  if (interactionType === 'kiss') {
    if (initiatorRole === 'boyfriend') {
      next.boyfriendKisses += 1;
    } else {
      next.girlfriendKisses += 1;
    }
    next.totalKisses = next.boyfriendKisses + next.girlfriendKisses;
  } else if (interactionType === 'hug') {
    next.totalHugs += 1;
  } else if (interactionType === 'dance') {
    next.totalDances += 1;
  }
  next.updatedAt = new Date().toISOString();
  return next;
}

export function computeAnniversaryCountdown(
  startDateIso: string,
  anniversaryDateIso: string,
  now = new Date(),
): {
  daysTogether: number;
  daysUntilNextAnniversary: number;
  nextAnniversaryYearCount: number;
  nextAnniversaryFormatted: string;
} {
  const start = new Date(startDateIso);
  const startMs = Number.isNaN(start.getTime()) ? now.getTime() : start.getTime();
  const daysTogether = Math.max(0, Math.floor((now.getTime() - startMs) / (1000 * 60 * 60 * 24)));

  const annivBase = new Date(anniversaryDateIso);
  const baseMonth = Number.isNaN(annivBase.getTime()) ? now.getUTCMonth() : annivBase.getUTCMonth();
  const baseDay = Number.isNaN(annivBase.getTime()) ? now.getUTCDate() : annivBase.getUTCDate();
  const baseYear = Number.isNaN(annivBase.getTime()) ? now.getUTCFullYear() : annivBase.getUTCFullYear();

  const todayMidnight = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  let candidateYear = now.getUTCFullYear();
  let candidateMs = Date.UTC(candidateYear, baseMonth, baseDay);
  if (candidateMs < todayMidnight) {
    candidateYear += 1;
    candidateMs = Date.UTC(candidateYear, baseMonth, baseDay);
  }
  const daysUntilNextAnniversary = Math.max(
    0,
    Math.round((candidateMs - todayMidnight) / (1000 * 60 * 60 * 24)),
  );
  const nextAnniversaryYearCount = Math.max(1, candidateYear - baseYear);
  const nextAnniversaryFormatted = new Date(candidateMs).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });

  return {
    daysTogether,
    daysUntilNextAnniversary,
    nextAnniversaryYearCount,
    nextAnniversaryFormatted,
  };
}
