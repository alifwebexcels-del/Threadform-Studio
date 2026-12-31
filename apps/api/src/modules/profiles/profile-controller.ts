import { Body, Controller, Delete, Get, HttpException, Param, Patch, Post, Put, StreamableFile } from '@nestjs/common';
import { ProfileError } from './profile-domain.js';
import { ProfileService } from './profile-service.js';

async function handle<T>(action: () => Promise<T>) {
  try { return await action(); }
  catch (e) {
    if (e instanceof ProfileError) throw new HttpException({ message: e.message }, e.status);
    throw e;
  }
}
@Controller('profiles')
export class ProfileController {
  constructor(private readonly profiles: ProfileService) {}
  @Get() list() { return handle(() => this.profiles.list()); }
  @Get(':id') get(@Param('id') id: string) { return handle(() => this.profiles.get(id)); }
  @Put(':id') update(@Param('id') id: string, @Body() body: unknown) { return handle(() => this.profiles.update(id, body)); }
  @Post(':id/kits') createKit(@Param('id') id: string, @Body() body: unknown) { return handle(() => this.profiles.saveKit(id, body)); }
  @Put(':id/kits/:kit') editKit(@Param('id') id: string, @Param('kit') kit: string, @Body() body: unknown) {
    return handle(() => this.profiles.saveKit(id, body, kit));
  }
  @Patch(':id/kits/:kit/archive') archive(@Param('id') id: string, @Param('kit') kit: string, @Body() body: { archived?: unknown }) {
    return handle(() => this.profiles.archive(id, kit, body?.archived));
  }
  @Put(':id/kits/:kit/artwork/:kind') upload(@Param('id') id: string, @Param('kit') kit: string,
    @Param('kind') kind: string, @Body() body: unknown) { return handle(() => this.profiles.artwork(id,kit,kind,body)); }
  @Delete(':id/kits/:kit/artwork/:kind') remove(@Param('id') id: string, @Param('kit') kit: string, @Param('kind') kind: string) {
    return handle(() => this.profiles.artwork(id,kit,kind,undefined,true));
  }
  @Get(':id/kits/:kit/artwork/:kind') download(@Param('id') id: string, @Param('kit') kit: string, @Param('kind') kind: string) {
    return handle(async () => {
      const art = await this.profiles.artwork(id,kit,kind);
      if (!art) throw new ProfileError('Artwork not found.', 404);
      return new StreamableFile(art.content, { type: art.mime_type, disposition: 'attachment' });
    });
  }
  @Get(':id/kits/:kit/artwork/:kind/versions/:version') version(@Param('id') id: string, @Param('kit') kit: string,
    @Param('kind') kind: string, @Param('version') version: string) {
    return handle(async () => {
      const art = await this.profiles.artworkVersion(id,kit,kind,version);
      return new StreamableFile(art.content, { type: art.mime_type, disposition: 'attachment' });
    });
  }
}
