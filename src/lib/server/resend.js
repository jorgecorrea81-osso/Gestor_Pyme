import { env } from '$env/dynamic/private';
import { Resend } from 'resend';

export const fromEmail = env.FROM_EMAIL ?? '';

export const resend = new Resend(env.RESEND_API_KEY ?? '');
