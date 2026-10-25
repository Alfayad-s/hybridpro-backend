import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { InternalGuard } from '../auth/internal.guard.js';
import { ContactService } from './contact.service.js';

@Controller('contact')
export class ContactController {
  constructor(private readonly contacts: ContactService) {}

  @Post('submissions')
  @UseGuards(InternalGuard)
  create(
    @Body()
    body: {
      name?: string;
      email?: string;
      phone?: string;
      goal?: string;
      planId?: string;
      planName?: string;
      planDetail?: string;
    },
  ) {
    return this.contacts
      .create({
        name: body.name || '',
        email: body.email || '',
        phone: body.phone,
        goal: body.goal || '',
        planId: body.planId,
        planName: body.planName,
        planDetail: body.planDetail,
      })
      .then((submission) => ({ ok: true, submission }));
  }

  @Post('visitors')
  @UseGuards(InternalGuard)
  visitors(@Body() body: { name?: string }) {
    return this.contacts.recordVisitor(body.name || '').then((visitor) => ({ ok: true, visitor }));
  }
}
