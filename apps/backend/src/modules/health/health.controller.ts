import { Controller, Get, Res, HttpStatus } from '@nestjs/common';
import { Response } from 'express';
import { HealthService } from './health.service';

@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get()
  async check(@Res({ passthrough: true }) res: Response) {
    const result = await this.healthService.check();

    if (result.isHealthy) {
      res.status(HttpStatus.OK);
      return {
        status: 'ok',
        timestamp: new Date().toISOString(),
      };
    }

    res.status(HttpStatus.SERVICE_UNAVAILABLE);
    return {
      status: 'error',
      code: result.code,
      message: result.message,
      timestamp: new Date().toISOString(),
    };
  }
}
