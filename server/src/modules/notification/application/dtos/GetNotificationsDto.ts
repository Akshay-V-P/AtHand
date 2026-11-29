import { UserRole } from "../../../auth/domain/enum/UserRole";

export interface GetNotificationsDto {
  recipientId: string;
  recipientRole?: UserRole;
  page?: number;
  limit?: number;
  isRead?: boolean;
}
