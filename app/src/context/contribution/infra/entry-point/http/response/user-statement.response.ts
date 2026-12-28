import { ApiProperty } from '@nestjs/swagger';
import type { UserStatement } from '../../../../app/contribution.app';
import { ClientStatementResponse } from './client-statement.response';

/**
 * UserStatementResponse represents what the client of a user contributed to the active natillera, with what the
 * clients that depend on it contributed.
 */
export class UserStatementResponse extends ClientStatementResponse {
    @ApiProperty({
        description:
            "What each client that depends on the user's client and takes part in the natillera contributed, ordered " +
            'by name; none when it has no dependents there.',
        type: ClientStatementResponse,
        isArray: true,
    })
    dependents!: ClientStatementResponse[];

    /**
     * Creates a UserStatementResponse from the statement of a user.
     * @param statement - What the user's client and its dependents contributed to the natillera.
     */
    public static fromUserStatement(statement: UserStatement): UserStatementResponse {
        const response = ClientStatementResponse.fill(new UserStatementResponse(), statement);
        response.dependents = statement.dependents.map((dependent) => ClientStatementResponse.fromDomain(dependent));
        return response;
    }
}
