import { AccountStatus, UserRole } from '@baba-tjba/shared';
import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { AccountActionDto } from './dto/account-action.dto';
import { CompleteOnboardingDto } from './dto/complete-onboarding.dto';
import { CreateUserDto } from './dto/create-user.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { UpdateOwnNameDto } from './dto/update-own-name.dto';
import { UpdatePlayerProfileDto } from './dto/update-player-profile.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { User } from './entities/user.entity';
import { PlayerProfilesService } from './player-profiles.service';
import type { PublicPlayerProfile } from './player-profiles.service';
import { UsersService } from './users.service';
import type {
  CreatedInvite,
  PublicAccountAction,
  PublicUser,
} from './users.service';

@ApiTags('users')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('users')
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
    private readonly profilesService: PlayerProfilesService,
  ) {}

  @Get()
  @Roles(UserRole.DIRETORIA)
  @ApiOkResponse({ description: 'Lista de usuários' })
  list(): Promise<PublicUser[]> {
    return this.usersService.list();
  }

  @Get('directory')
  @ApiOkResponse({
    description: 'Lista resumida para votos/escalação (autenticados)',
  })
  async directory(): Promise<
    Array<{ id: string; name: string; role: UserRole; positions: string[] }>
  > {
    const users = (await this.usersService.list()).filter(
      (u) => u.active && u.accountStatus === AccountStatus.ACTIVE,
    );
    const positions = await this.profilesService.positionsByUserIds(
      users.map((u) => u.id),
    );
    return users.map((u) => ({
      id: u.id,
      name: u.name,
      role: u.role,
      positions: positions.get(u.id) ?? [],
    }));
  }

  @Get('me')
  @ApiOkResponse({ description: 'Usuário autenticado' })
  me(@CurrentUser() user: User): PublicUser {
    return this.usersService.toPublic(user);
  }

  @Patch('me')
  @ApiOkResponse({ description: 'Atualiza o próprio nome' })
  updateMe(
    @CurrentUser() user: User,
    @Body() dto: UpdateOwnNameDto,
  ): Promise<PublicUser> {
    return this.usersService.updateOwnName(user.id, dto);
  }

  @Post('me/onboarding')
  @ApiOkResponse({ description: 'Conclui o primeiro acesso' })
  completeOnboarding(
    @CurrentUser() user: User,
    @Body() dto: CompleteOnboardingDto,
  ): Promise<PublicUser> {
    return this.usersService.completeOnboarding(user.id, dto);
  }

  @Get('me/profile')
  @ApiOkResponse({ description: 'Perfil de jogador do usuário autenticado' })
  myProfile(@CurrentUser() user: User): Promise<PublicPlayerProfile> {
    return this.profilesService.getByUserId(user.id);
  }

  @Patch('me/profile')
  @ApiOkResponse({ description: 'Atualiza próprio perfil de jogador' })
  updateMyProfile(
    @CurrentUser() user: User,
    @Body() dto: UpdatePlayerProfileDto,
  ): Promise<PublicPlayerProfile> {
    return this.profilesService.update(user.id, dto);
  }

  @Get(':id/account-actions')
  @Roles(UserRole.DIRETORIA)
  @ApiOkResponse({ description: 'Histórico de ações da conta' })
  listAccountActions(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<PublicAccountAction[]> {
    return this.usersService.listAccountActions(id);
  }

  @Post(':id/account-actions')
  @Roles(UserRole.DIRETORIA)
  @ApiOkResponse({ description: 'Aplica ação de conta com justificativa' })
  applyAccountAction(
    @CurrentUser() actor: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AccountActionDto,
  ): Promise<PublicUser> {
    return this.usersService.applyAccountAction(actor, id, dto);
  }

  @Get(':id/profile')
  @Roles(UserRole.DIRETORIA)
  @ApiOkResponse({ description: 'Perfil de jogador por id' })
  async getProfile(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<PublicPlayerProfile> {
    await this.usersService.findById(id);
    return this.profilesService.getByUserId(id);
  }

  @Patch(':id/profile')
  @Roles(UserRole.DIRETORIA)
  @ApiOkResponse({ description: 'Atualiza perfil de jogador (DIRETORIA)' })
  async updateProfile(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdatePlayerProfileDto,
  ): Promise<PublicPlayerProfile> {
    await this.usersService.findById(id);
    return this.profilesService.update(id, dto);
  }

  @Post()
  @Roles(UserRole.DIRETORIA)
  @ApiCreatedResponse({ description: 'Usuário criado com convite' })
  create(@Body() dto: CreateUserDto): Promise<CreatedInvite> {
    return this.usersService.create(dto);
  }

  @Post(':id/invite')
  @Roles(UserRole.DIRETORIA)
  @ApiOkResponse({ description: 'Gera novo link e PIN de convite' })
  regenerateInvite(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<CreatedInvite> {
    return this.usersService.regenerateInvite(id);
  }

  @Patch(':id')
  @Roles(UserRole.DIRETORIA)
  @ApiOkResponse({ description: 'Usuário atualizado' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateUserDto,
  ): Promise<PublicUser> {
    return this.usersService.update(id, dto);
  }

  @Post(':id/reset-password')
  @Roles(UserRole.DIRETORIA)
  @ApiOkResponse({ description: 'PIN/senha redefinido' })
  async resetPassword(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ResetPasswordDto,
  ): Promise<{ ok: true }> {
    await this.usersService.resetPassword(id, dto);
    return { ok: true };
  }
}
