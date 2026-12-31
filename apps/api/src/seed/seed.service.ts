import { UserRole } from '@baba-tjba/shared';
import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { UsersService } from '../users/users.service';

@Injectable()
export class SeedService implements OnModuleInit {
  private readonly logger = new Logger(SeedService.name);

  constructor(
    private readonly usersService: UsersService,
    private readonly config: ConfigService,
  ) {}

  async onModuleInit(): Promise<void> {
    const enabled = this.config.get<string>('SEED_ENABLED', 'true') === 'true';
    if (!enabled) {
      return;
    }

    await this.seedDiretoria();
  }

  private async seedDiretoria(): Promise<void> {
    const count = await this.usersService.countByRole(UserRole.DIRETORIA);
    if (count > 0) {
      this.logger.log('Seed DIRETORIA: já existe usuário, pulando.');
      return;
    }

    const phone = this.config.get<string>(
      'SEED_DIRETORIA_PHONE',
      '71999990000',
    );
    const password = this.config.get<string>(
      'SEED_DIRETORIA_PASSWORD',
      '1234',
    );
    const name = this.config.get<string>(
      'SEED_DIRETORIA_NAME',
      'Diretoria Baba TJBA',
    );

    await this.usersService.createSeedUser({
      name,
      phone,
      password,
      role: UserRole.DIRETORIA,
    });

    this.logger.warn(
      `Seed DIRETORIA criado: phone=${phone} (troque o PIN em produção)`,
    );
  }
}
