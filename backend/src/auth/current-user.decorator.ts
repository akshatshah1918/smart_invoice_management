import { createParamDecorator, ExecutionContext } from '@nestjs/common';

export type RequestUser = {
  id: number;
  email: string;
  name: string;
  role: { id: number; key: string; name: string };
  permissions: string[];
};

export const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext) => {
  const request = ctx.switchToHttp().getRequest();
  return request.user as RequestUser;
});

