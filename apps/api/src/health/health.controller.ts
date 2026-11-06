import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { APP_NAME } from '@baba-tjba/shared';

@ApiTags('health')
@Controller('health')
export class HealthController {
  @Get()
  @ApiOkResponse({ description: 'API healthy' })
  check() {
    return {
      status: 'ok',
      app: APP_NAME,
      timestamp: new Date().toISOString(),
    };
  }
}
