import { plainToInstance } from 'class-transformer';
import { GetClientsRequest } from './get-clients.request';

describe('GetClientsRequest', () => {
    it('reads the page and the page size of the query string as numbers', () => {
        const request = plainToInstance(GetClientsRequest, { page: '2', pageSize: '50', search: 'ana' });

        expect(request).toEqual(expect.objectContaining({ page: 2, pageSize: 50, search: 'ana' }));
    });
});
