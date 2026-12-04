// Core data model: chip types, circuits (netlists with a layout), and wires.

export type Side = 'left' | 'right' | 'top' | 'bottom';
export type Prim = 'and' | 'or' | 'not';
export type Shape = 'and' | 'or' | 'not' | 'xor' | 'mux' | 'box';

export interface PinSpec {
  name: string;
  width: number;
  side: Side;
}

export interface ChipType {
  id: string;
  /** Short name printed on the part, e.g. "ADD8". */
  name: string;
  /** Plain-language name, e.g. "8-bit adder". */
  title: string;
  inputs: PinSpec[];
  outputs: PinSpec[];
  prim?: Prim;
  circuit?: Circuit;
  shape: Shape;
  /** Body width for box-shaped chips. */
  w?: number;
  blurb: string;
}

export interface Endpoint {
  node: string;
  pin: string;
  /** Bit range [lo, hi] inclusive. Omitted means the whole pin. */
  lo?: number;
  hi?: number;
}

export interface WireDef {
  id: string;
  from: Endpoint;
  to: Endpoint;
}

interface NodeBase {
  id: string;
  /** Centre of the node on the board. */
  x: number;
  y: number;
}

export interface InNode extends NodeBase {
  kind: 'in';
  name: string;
  width: number;
  /** List bit taps from the most significant bit down. */
  desc?: boolean;
  /** Side the ports sit on (default right). */
  side?: Side;
}

export interface OutNode extends NodeBase {
  kind: 'out';
  name: string;
  width: number;
  desc?: boolean;
  /** Also show the value read as a signed (two's complement) number. */
  signed?: boolean;
  side?: Side;
}

export interface ChipNode extends NodeBase {
  kind: 'chip';
  type: string;
  /** Pins whose bit taps are listed from the most significant bit down. */
  desc?: string[];
}

export interface ConstNode extends NodeBase {
  kind: 'const';
  value: 0 | 1;
}

export type NodeDef = InNode | OutNode | ChipNode | ConstNode;

export interface Circuit {
  nodes: NodeDef[];
  wires: WireDef[];
}

export const TERMINAL_PIN = 'v';
