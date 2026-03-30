import { UserRole } from '../constants/permissions.constant';

declare global {
    namespace Express {
        interface Request {
            user?: {
                id: number;
                role: UserRole;
            };
        }
    }
}
