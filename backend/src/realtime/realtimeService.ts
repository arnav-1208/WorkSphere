
import { getIO } from "./socket";

export interface RealtimeEventData {
  organizationId: string;
  event: string;
  data: Record<string, unknown>;
  recipientMembershipId?: string;
}

export function emitOrganizationEvent(
  organizationId: string,
  event: string,
  data: Record<string, unknown>
): void {
  if (!organizationId || !event) {
    throw new Error("Organization ID and event name are required.");
  }

  getIO()
    .to(`organization:${organizationId}`)
    .emit(event, data);
}

export function emitMembershipEvent(
  membershipId: string,
  event: string,
  data: Record<string, unknown>
): void {
  if (!membershipId || !event) {
    throw new Error("Membership ID and event name are required.");
  }

  getIO()
    .to(`membership:${membershipId}`)
    .emit(event, data);
}

export function emitRealtimeEvent(
  eventData: RealtimeEventData
): void {
  if (eventData.recipientMembershipId) {
    emitMembershipEvent(
      eventData.recipientMembershipId,
      eventData.event,
      eventData.data
    );
    return;
  }

  emitOrganizationEvent(
    eventData.organizationId,
    eventData.event,
    eventData.data
  );
}
