import { HttpStatus } from '@nestjs/common';
import { Exception } from '../error/exception';
import { SharedErrorMessages } from '../error/shared-error.constant';

/** The page size used when none is requested. */
export const DEFAULT_PAGE_SIZE = 20;

/** The largest page that can be requested, so a single request cannot read a whole table. */
export const MAX_PAGE_SIZE = 100;

/**
 * Pagination is the slice of a list that is requested: the page number, starting at 1, and how many items each
 * page has.
 */
export class Pagination {
    /**
     * @param _page - The page number, starting at 1.
     * @param _pageSize - How many items each page has.
     */
    private constructor(
        private readonly _page: number,
        private readonly _pageSize: number,
    ) {}

    /**
     * Creates a Pagination, validating the page and its size.
     * @param page - The page number, starting at 1. Defaults to the first page.
     * @param pageSize - How many items each page has, from 1 to MAX_PAGE_SIZE. Defaults to DEFAULT_PAGE_SIZE.
     * @throws Exception (400) if the page or its size are not valid.
     */
    public static create(page: number = 1, pageSize: number = DEFAULT_PAGE_SIZE): Pagination {
        if (!Number.isInteger(page) || page < 1) {
            throw new Exception(SharedErrorMessages.invalidPage(page), HttpStatus.BAD_REQUEST);
        }
        if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > MAX_PAGE_SIZE) {
            throw new Exception(SharedErrorMessages.invalidPageSize(pageSize, MAX_PAGE_SIZE), HttpStatus.BAD_REQUEST);
        }
        return new Pagination(page, pageSize);
    }

    get page(): number {
        return this._page;
    }

    get pageSize(): number {
        return this._pageSize;
    }

    /** How many items come before this page. */
    get offset(): number {
        return (this._page - 1) * this._pageSize;
    }
}

/**
 * Page is one page of a list: its items and what is needed to move through the rest.
 */
export interface Page<T> {
    readonly items: T[];
    /** How many items the whole list has. */
    readonly total: number;
    readonly page: number;
    readonly pageSize: number;
}
