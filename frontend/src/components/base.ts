import { LitElement } from "lit";
import { property } from "lit/decorators.js";
import type { Ctx } from "../ctx";

export class DsBase extends LitElement {
  @property({ attribute: false }) ctx!: Ctx;
}
