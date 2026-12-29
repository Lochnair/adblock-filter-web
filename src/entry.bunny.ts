import * as BunnySDK from '@bunny.net/edgescript-sdk';
import { app } from './app';

BunnySDK.net.http.serve((req: Request) => app.fetch(req));
