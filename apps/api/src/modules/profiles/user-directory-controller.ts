import { Body, Controller, Get, HttpException, Param, Patch, Put } from '@nestjs/common';
import { ProfileError } from './profile-domain.js';
import { UserDirectoryService } from './user-directory-service.js';

async function handle<T>(action: () => Promise<T>) {
  try {
    return await action();
  } catch (error) {
    if (error instanceof ProfileError) throw new HttpException({ message: error.message }, error.status);
    throw error;
  }
}

@Controller('user-directory')
export class UserDirectoryController {
  constructor(private readonly directory: UserDirectoryService) {}

  @Get()
  list() {
    return handle(() => this.directory.list());
  }

  @Put(':id')
  update(@Param('id') id: string, @Body() body: unknown) {
    return handle(() => this.directory.update(id, body));
  }

  @Patch(':id/archive')
  archive(@Param('id') id: string, @Body() body: { archived?: unknown }) {
    return handle(() => this.directory.archive(id, body?.archived));
  }
}
