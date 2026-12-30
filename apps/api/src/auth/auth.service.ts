import { UserRole } from '@baba-tjba/shared';
import {
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import {
  PublicInvite,
  PublicUser,
  UsersService,
} from '../users/users.service';
import { LoginDto } from './dto/login.dto';

type JwtPayload = {
  sub: string;
  phone: string;
  role: UserRole;
};

type AuthTokens = {
  accessToken: string;
  refreshToken: string;
};

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
  ) {}

  async login(dto: LoginDto): Promise<AuthTokens & { user: PublicUser }> {
    const user = await this.usersService.findByPhone(dto.phone);
    if (!user) {
      throw new UnauthorizedException('Telefone ou PIN inválidos');
    }

    const valid = await this.usersService.validatePassword(
      user,
      dto.password,
    );
    if (!valid) {
      throw new UnauthorizedException('Telefone ou PIN inválidos');
    }

    if (!this.usersService.isAccountActive(user)) {
      throw new UnauthorizedException(this.usersService.accessMessage(user));
    }

    const tokens = await this.issueTokens(user.id, user.phone, user.role);
    return { ...tokens, user: this.usersService.toPublic(user) };
  }

  getInvite(token: string): Promise<PublicInvite> {
    return this.usersService.getInvite(token);
  }

  changePassword(
    userId: string,
    password: string,
    confirmPassword: string,
  ): Promise<PublicUser> {
    return this.usersService.changePassword(userId, password, confirmPassword);
  }

  async refresh(refreshToken: string): Promise<AuthTokens> {
    try {
      const payload = await this.jwtService.verifyAsync<JwtPayload>(
        refreshToken,
        {
          secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'),
        },
      );

      const user = await this.usersService.findById(payload.sub);
      if (!this.usersService.isAccountActive(user)) {
        throw new UnauthorizedException(this.usersService.accessMessage(user));
      }

      return this.issueTokens(user.id, user.phone, user.role);
    } catch {
      throw new UnauthorizedException('Refresh token inválido');
    }
  }

  private async issueTokens(
    userId: string,
    phone: string,
    role: UserRole,
  ): Promise<AuthTokens> {
    const payload: JwtPayload = { sub: userId, phone, role };

    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(payload, {
        secret: this.config.getOrThrow<string>('JWT_SECRET'),
        expiresIn: this.config.get<string>('JWT_EXPIRES_IN', '15m') as `${number}m`,
      }),
      this.jwtService.signAsync(payload, {
        secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'),
        expiresIn: this.config.get<string>(
          'JWT_REFRESH_EXPIRES_IN',
          '7d',
        ) as `${number}d`,
      }),
    ]);

    return { accessToken, refreshToken };
  }
}
