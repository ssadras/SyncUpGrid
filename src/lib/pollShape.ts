import { customAlphabet } from "nanoid";
import type { Poll, Response as ResponseRow, User } from "@prisma/client";
import { GridValue, PollMode } from "./grid";
import type { UserRole } from "./session";

// Unambiguous alphabet (no 0/O/1/I/l) since this token can end up copy-pasted by hand.
const nanoidToken = customAlphabet("23456789abcdefghjkmnpqrstuvwxyz", 12);

export function generatePublicToken(): string {
  return nanoidToken();
}

export interface PollDTO {
  id: string;
  title: string;
  publicToken: string;
  days: string[];
  mode: PollMode;
  dates: string[] | null;
  startHour: number;
  endHour: number;
  blockMinutes: number;
  expectedCount: number | null;
  closed: boolean;
  hasPassword: boolean;
  ownerId: string;
  ownerDisplayName?: string; // only populated where the caller included the owner relation (e.g. admin's "all polls" view)
  createdAt: string;
  updatedAt: string;
}

export function toPollDTO(poll: Poll & { owner?: User }): PollDTO {
  return {
    id: poll.id,
    title: poll.title,
    publicToken: poll.publicToken,
    days: JSON.parse(poll.days) as string[],
    mode: poll.mode as PollMode,
    dates: poll.dates == null ? null : (JSON.parse(poll.dates) as string[]),
    startHour: poll.startHour,
    endHour: poll.endHour,
    blockMinutes: poll.blockMinutes,
    expectedCount: poll.expectedCount,
    closed: poll.closed,
    hasPassword: poll.passwordHash != null,
    ownerId: poll.ownerId,
    ownerDisplayName: poll.owner?.displayName,
    createdAt: poll.createdAt.toISOString(),
    updatedAt: poll.updatedAt.toISOString(),
  };
}

export interface ResponseDTO {
  id: string;
  pollId: string;
  name: string;
  grid: GridValue;
  respondentUserId: string | null;
  createdAt: string;
  updatedAt: string;
}

export function toResponseDTO(row: ResponseRow): ResponseDTO {
  return {
    id: row.id,
    pollId: row.pollId,
    name: row.name,
    grid: JSON.parse(row.grid) as GridValue,
    respondentUserId: row.respondentUserId,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export interface UserDTO {
  id: string;
  username: string;
  displayName: string;
  role: UserRole;
  pollCount?: number;
  createdAt: string;
}

export function toUserDTO(user: User & { _count?: { polls: number } }): UserDTO {
  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    role: user.role as UserRole,
    pollCount: user._count?.polls,
    createdAt: user.createdAt.toISOString(),
  };
}
