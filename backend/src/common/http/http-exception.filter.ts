import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';

interface PrismaKnownErrorLike {
  code: string;
  meta?: { target?: unknown; field_name?: string };
}

function isPrismaKnownError(error: unknown): error is PrismaKnownErrorLike {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    typeof (error as { code: unknown }).code === 'string' &&
    (error as { code: string }).code.startsWith('P2')
  );
}

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const req = http.getRequest<Request>();
    const res = http.getResponse<Response>();
    const timestamp = new Date().toISOString();
    const path = req.url;

    if (exception instanceof HttpException) {
      const statusCode = exception.getStatus();
      const response = exception.getResponse();

      let message: string;
      let errors: string[] | undefined;
      let error = exception.name;

      if (typeof response === 'string') {
        message = response;
      } else {
        const body = response as {
          message?: string | string[];
          error?: string;
        };
        if (Array.isArray(body.message)) {
          message = body.message[0] ?? exception.message;
          errors = body.message;
        } else {
          message = body.message ?? exception.message;
        }
        error = body.error ?? exception.name;
      }

      res.status(statusCode).json({
        success: false,
        statusCode,
        message,
        ...(errors ? { errors } : {}),
        error,
        timestamp,
        path,
      });
      return;
    }

    if (isPrismaKnownError(exception)) {
      const mapped = this.mapPrismaError(exception);
      res.status(mapped.statusCode).json({
        success: false,
        statusCode: mapped.statusCode,
        message: mapped.message,
        error: mapped.error,
        timestamp,
        path,
      });
      return;
    }

    this.logger.error(
      exception instanceof Error ? exception.stack : String(exception),
    );
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      success: false,
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      message: 'Terjadi kesalahan internal pada server',
      error: 'Internal Server Error',
      timestamp,
      path,
    });
  }

  private mapPrismaError(error: PrismaKnownErrorLike): {
    statusCode: number;
    message: string;
    error: string;
  } {
    switch (error.code) {
      case 'P2002':
        return {
          statusCode: HttpStatus.CONFLICT,
          message: 'Data duplikat sudah terdaftar',
          error: 'Conflict',
        };
      case 'P2003':
        return {
          statusCode: HttpStatus.BAD_REQUEST,
          message: 'Referensi data relasi tidak valid atau masih digunakan',
          error: 'Bad Request',
        };
      case 'P2025':
        return {
          statusCode: HttpStatus.NOT_FOUND,
          message: 'Data tidak ditemukan',
          error: 'Not Found',
        };
      default:
        return {
          statusCode: HttpStatus.BAD_REQUEST,
          message: 'Kesalahan operasi database',
          error: 'Bad Request',
        };
    }
  }
}
