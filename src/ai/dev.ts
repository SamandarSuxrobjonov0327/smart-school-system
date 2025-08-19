import { config } from 'dotenv';
config();

import '@/ai/flows/attendance-reasoning.ts';
import '@/ai/flows/financial-assistant.ts';
import '@/ai/flows/create-notification.ts';
import '@/ai/flows/send-message.ts';
import '@/ai/flows/link-telegram-account.ts';
