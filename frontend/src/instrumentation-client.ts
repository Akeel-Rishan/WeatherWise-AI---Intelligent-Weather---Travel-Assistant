import { z } from 'zod';

// Use Zod's interpreter so browser validation works without generated JavaScript.
z.config({ jitless: true });
