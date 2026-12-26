import { createRouter, parseSearchWith, stringifySearchWith } from "@tanstack/react-router";
import { AppErrorComponent } from "@/lib/error-component";
import { previewPathRewrite } from "@/lib/preview-path-prefix";
import { routeTree } from "./routeTree.gen";

// Every value in an address of this app is plain text. The router's own way would read ?org=482931 as a number, and then
// send the phone to a second address with quotes in it before the page opens. Old links with those quotes still work.
const plain = (value: string) => (/^".*"$/.test(value) ? value.slice(1, -1) : value);

export function getRouter() {
  return createRouter({
    routeTree,
    rewrite: previewPathRewrite(),
    parseSearch: parseSearchWith(plain),
    stringifySearch: stringifySearchWith(JSON.stringify),
    defaultErrorComponent: AppErrorComponent,
  });
}
