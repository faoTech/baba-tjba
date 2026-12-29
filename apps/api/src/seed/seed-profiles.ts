import { HeartTeam, PlayerPosition, UserRole } from '@baba-tjba/shared';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module';
import type { UpdatePlayerProfileDto } from '../users/dto/update-player-profile.dto';
import { PlayerProfilesService } from '../users/player-profiles.service';
import { UsersService } from '../users/users.service';

const { GK, CB, LB, RB, CDM, CM, CAM, LW, RW, ST } = PlayerPosition;

// Dez vagas de linha de um 4-3-3, cada uma com uma posição secundária.
const LINE_POSITIONS: PlayerPosition[][] = [
  [CB, CDM],
  [ST, RW],
  [LB, LW],
  [CM, CAM],
  [CB, RB],
  [LW, ST],
  [RB, CB],
  [CDM, CM],
  [RW, CAM],
  [CAM, CM],
];

const NICKNAMES: Record<string, string> = {
  Adriano: 'Didi',
  André: 'Dedé',
  Breno: 'Breninho',
  Bruno: 'Brunão',
  Caio: 'Cainho',
  César: 'Cesinha',
  Daniel: 'Dan',
  Diego: 'Dieguinho',
  Eduardo: 'Dudu',
  Elias: 'Lias',
  Fábio: 'Fabinho',
  Felipe: 'Lipe',
  Gustavo: 'Guga',
  Heitor: 'Muralha',
  Henrique: 'Rique',
  Igor: 'Igão',
  Ivo: 'Ivão',
  João: 'Jota',
  Júlio: 'Juca',
  Kleber: 'Klebão',
  Leandro: 'Léo',
  Lucas: 'Luquinha',
  Marcelo: 'Celo',
  Nelson: 'Nelsinho',
  Otávio: 'Tavinho',
  Paulo: 'Paulinho',
  Rafael: 'Rafa',
  Sérgio: 'Serginho',
  Thiago: 'Tiaguinho',
  Ubirajara: 'Bira',
  Vitor: 'Vitinho',
  Wagner: 'Waguinho',
  Xavier: 'Xavinho',
  Yuri: 'Yurizinho',
};

function nicknameFor(name: string): string {
  const first = name.trim().split(/\s+/)[0];
  return (NICKNAMES[first] ?? first).slice(0, 40);
}

async function main() {
  // Não reexecuta o seed de inicialização (usuários e mensalidades).
  process.env.SEED_ENABLED = 'false';
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn'],
  });

  try {
    const users = await app.get(UsersService).list();
    const profiles = app.get(PlayerProfilesService);
    const rows = await Promise.all(
      users.map(async (user) => ({
        user,
        profile: await profiles.getByUserId(user.id),
      })),
    );

    const teamCount = { [HeartTeam.BAHIA]: 0, [HeartTeam.VITORIA]: 0 };
    for (const { profile } of rows) {
      if (profile.heartTeam) teamCount[profile.heartTeam] += 1;
    }

    let lineIndex = 0;
    let updated = 0;
    for (const [index, { user, profile }] of rows.entries()) {
      const patch: UpdatePlayerProfileDto = {};

      if (!profile.nickname) patch.nickname = nicknameFor(user.name);

      if (!profile.birthday) {
        // 97 é primo com 336, então as datas não se repetem cedo.
        const offset = (index * 97) % 336;
        patch.birthday = {
          month: (offset % 12) + 1,
          day: Math.floor(offset / 12) + 1,
        };
      }

      if (!profile.heartTeam) {
        const team =
          teamCount[HeartTeam.BAHIA] <= teamCount[HeartTeam.VITORIA]
            ? HeartTeam.BAHIA
            : HeartTeam.VITORIA;
        teamCount[team] += 1;
        patch.heartTeam = team;
      }

      if (!profile.positions.length && user.role !== UserRole.SOCIO_TORCEDOR) {
        patch.positions =
          user.role === UserRole.GOLEIRO
            ? [GK]
            : LINE_POSITIONS[lineIndex++ % LINE_POSITIONS.length];
      }

      if (Object.keys(patch).length) {
        await profiles.update(user.id, patch);
        updated += 1;
      }
    }

    console.log(`Seed de perfis: ${updated} de ${rows.length} atualizados.`);
  } finally {
    await app.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
