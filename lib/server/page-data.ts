import { cache } from 'react';
import { readData } from './store';

/**
 * The family data for one page render. The layout (side panel) and the page
 * both need it; `cache` makes that one read of the store per request.
 */
export const loadFamily = cache(() => readData());
