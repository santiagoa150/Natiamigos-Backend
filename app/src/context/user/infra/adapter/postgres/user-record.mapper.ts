import { User } from '../../../domain/user';
import { UserRecord } from './user.entity';

/**
 * UserRecordMapper converts between the User domain entity and its UserRecord persistence representation.
 */
export class UserRecordMapper {
    /**
     * Creates a User domain entity from a UserRecord.
     * @param record - The UserRecord to convert.
     * @returns The resulting User domain entity.
     */
    public create(record: UserRecord): User {
        return User.create(
            record.id,
            record.name,
            record.email,
            record.password,
            record.status,
            record.role,
            record.clientId ?? null,
        );
    }

    /**
     * Normalizes a User domain entity into its UserRecord representation.
     * @param domain - The User domain entity to convert.
     * @returns The resulting UserRecord.
     */
    public normalize(domain: User): UserRecord {
        const record = new UserRecord();
        record.id = domain.id.toString();
        record.name = domain.name.toString();
        record.email = domain.email.toString();
        record.password = domain.password.toString();
        record.status = domain.status.toString();
        record.role = domain.role.toString();
        record.clientId = domain.clientId?.toString() ?? null;
        return record;
    }
}
