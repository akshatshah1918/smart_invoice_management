import { IsEmail, IsNotEmpty, IsNumber, IsString } from 'class-validator';

export class SendInvoiceDto {
  @IsEmail()
  to: string;

  @IsString()
  @IsNotEmpty()
  subject: string;

  @IsString()
  @IsNotEmpty()
  message: string;

  @IsString()
  @IsNotEmpty()
  buyerName: string;

  @IsString()
  @IsNotEmpty()
  invoiceNumber: string;

  @IsNumber()
  @IsNotEmpty()
  invoiceTotal: number;

  @IsString()
  @IsNotEmpty()
  dueDate: string;

  @IsNumber()
  invoiceId: number;
}
