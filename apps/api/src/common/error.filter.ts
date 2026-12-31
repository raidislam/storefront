import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { ErrorCode, ErrorResponse } from 'contracts';
import type { Response } from 'express';

const codes: Partial<Record<number, ErrorCode>> = {
  400: 'VALIDATION_ERROR',
  401: 'UNAUTHORIZED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  413: 'VALIDATION_ERROR',
  429: 'RATE_LIMITED',
};

// Every error leaves the API in the shape defined by packages/contracts.
@Catch()
export class ErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger(ErrorFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<Response>();
    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : bodyParserStatus(exception);

    if (status >= 500) this.logger.error(exception);

    const body: ErrorResponse = {
      code: codes[status] ?? (status < 500 ? 'VALIDATION_ERROR' : 'INTERNAL_ERROR'),
      message: messageFor(exception, status),
    };
    response.status(status).json(body);
  }
}

function bodyParserStatus(exception: unknown): number {
  const status = (exception as { status?: unknown } | null)?.status;
  return typeof status === 'number' && status >= 400 && status < 500
    ? status
    : HttpStatus.INTERNAL_SERVER_ERROR;
}

function messageFor(exception: unknown, status: number): string {
  // Unexpected errors can contain internal details, so they are not echoed.
  if (!(exception instanceof HttpException)) {
    return status < 500 ? 'Invalid request' : 'Internal server error';
  }
  if (status === 429) return 'Too many requests';
  const payload = exception.getResponse();
  if (typeof payload === 'string') return payload;
  const { message } = payload as { message?: string | string[] };
  return [message ?? exception.message].flat().join('; ');
}
