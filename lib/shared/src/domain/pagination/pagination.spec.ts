import { HttpStatus } from '@nestjs/common';
import { syncExceptionOf } from '@test/support/unit';
import { DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE, Pagination } from './pagination';

describe('Pagination', () => {
    it('defaults to the first page of the default size', () => {
        const pagination = Pagination.create();

        expect(pagination.page).toBe(1);
        expect(pagination.pageSize).toBe(DEFAULT_PAGE_SIZE);
        expect(pagination.offset).toBe(0);
    });

    it('skips the items of the previous pages', () => {
        expect(Pagination.create(3, 10).offset).toBe(20);
    });

    it('accepts the largest page size', () => {
        expect(Pagination.create(1, MAX_PAGE_SIZE).pageSize).toBe(MAX_PAGE_SIZE);
    });

    it.each([0, -1, 1.5, Number.NaN])('rejects the page %p', (page) => {
        expect(syncExceptionOf(() => Pagination.create(page, 10)).getStatus()).toBe(HttpStatus.BAD_REQUEST);
    });

    it.each([0, MAX_PAGE_SIZE + 1, 2.5])('rejects the page size %p', (pageSize) => {
        const error = syncExceptionOf(() => Pagination.create(1, pageSize));

        expect(error.getStatus()).toBe(HttpStatus.BAD_REQUEST);
        expect(error.message).toContain(String(MAX_PAGE_SIZE));
    });
});
