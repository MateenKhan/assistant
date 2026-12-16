import { type CloudFetch, type CloudServer, installCloudServer } from '../storage/own-server';

export type FetchCloudOptions = { readonly baseUrl: string; readonly fetch?: CloudFetch };

const browserFetch: CloudFetch = (url, init) => fetch(url, init);

export function fetchCloudServer(options: FetchCloudOptions): CloudServer {
  return { baseUrl: options.baseUrl.replace(/\/+$/, ''), fetch: options.fetch ?? browserFetch };
}

export function installFetchCloud(options: FetchCloudOptions): CloudServer {
  const server = fetchCloudServer(options);
  installCloudServer(server);
  return server;
}
