import { FeeStatus, UserRole } from '@baba-tjba/shared';
import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { FinanceService } from '../finance/finance.service';
import { UsersService } from '../users/users.service';

const ASSOCIADO_SEED_COUNT = 30;
const ASSOCIADO_PHONE_BASE = 71991110000;
const ASSOCIADO_PASSWORD = '1234';

const GOLEIRO_SEED_COUNT = 3;
const GOLEIRO_PHONE_BASE = 71991120000;
const GOLEIRO_PASSWORD = '1234';

const GOLEIRO_NAMES = ['Heitor Vale', 'Ivo Mendes', 'Júlio Farias'];

const ASSOCIADO_NAMES = [
  'André Almeida',
  'Bruno Barbosa',
  'Caio Cardoso',
  'Diego Dias',
  'Eduardo Esteves',
  'Fábio Freitas',
  'Gustavo Gomes',
  'Henrique Azevedo',
  'Igor Costa',
  'João Pedro',
  'Kleber Nunes',
  'Leandro Lopes',
  'Marcelo Martins',
  'Nelson Neves',
  'Otávio Oliveira',
  'Paulo Pinto',
  'Rafael Rocha',
  'Sérgio Santos',
  'Thiago Teixeira',
  'Ubirajara Luz',
  'Vitor Vieira',
  'Wagner Wanderley',
  'Xavier Campos',
  'Yuri Borges',
  'Zeca Andrade',
  'Adriano Pires',
  'Breno Castro',
  'César Moura',
  'Daniel Farias',
  'Elias Correia',
];

@Injectable()
export class SeedService implements OnModuleInit {
  private readonly logger = new Logger(SeedService.name);

  constructor(
    private readonly usersService: UsersService,
    private readonly financeService: FinanceService,
    private readonly config: ConfigService,
  ) {}

  async onModuleInit(): Promise<void> {
    const enabled = this.config.get<string>('SEED_ENABLED', 'true') === 'true';
    if (!enabled) {
      return;
    }

    await this.seedDiretoria();
    await this.seedAssociados();
    await this.seedGoleiros();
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

  private async seedAssociados(): Promise<void> {
    const { year, month } = this.financeService.currentCompetence();
    let created = 0;
    let feesPaid = 0;
    await this.financeService.ensureSettings();
    const settings = await this.financeService.getSettings();

    for (let i = 0; i < ASSOCIADO_SEED_COUNT; i += 1) {
      const phone = String(ASSOCIADO_PHONE_BASE + i + 1);
      const name = ASSOCIADO_NAMES[i] ?? `Associado ${String(i + 1).padStart(2, '0')}`;

      let user = await this.usersService.findByPhone(phone);
      if (!user) {
        const createdUser = await this.usersService.createSeedUser({
          name,
          phone,
          password: ASSOCIADO_PASSWORD,
          role: UserRole.ASSOCIADO,
        });
        user = await this.usersService.findById(createdUser.id);
        created += 1;
      }

      await this.financeService.upsert({
        userId: user.id,
        year,
        month,
        status: FeeStatus.PAID,
        amountCents: settings.memberFeeCents,
        notes: 'Seed: mensalidade em dia',
      });
      feesPaid += 1;
    }

    this.logger.log(
      `Seed ASSOCIADO: ${created} criados, ${feesPaid} com mensalidade ${String(month).padStart(2, '0')}/${year} paga. Telefones 71991110001–71991110030, PIN ${ASSOCIADO_PASSWORD}.`,
    );
  }

  private async seedGoleiros(): Promise<void> {
    let created = 0;

    for (let i = 0; i < GOLEIRO_SEED_COUNT; i += 1) {
      const phone = String(GOLEIRO_PHONE_BASE + i + 1);
      const name = GOLEIRO_NAMES[i] ?? `Goleiro ${String(i + 1).padStart(2, '0')}`;

      const user = await this.usersService.findByPhone(phone);
      if (!user) {
        await this.usersService.createSeedUser({
          name,
          phone,
          password: GOLEIRO_PASSWORD,
          role: UserRole.GOLEIRO,
        });
        created += 1;
      }
    }

    this.logger.log(
      `Seed GOLEIRO: ${created} criados. Telefones 71991120001–71991120003, PIN ${GOLEIRO_PASSWORD}. Isentos de mensalidade.`,
    );
  }
}
