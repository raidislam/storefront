import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC = 'isPublic';
/** Opens a route that would otherwise require a session. */
export const Public = () => SetMetadata(IS_PUBLIC, true);
