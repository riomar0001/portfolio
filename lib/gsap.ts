"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { Draggable } from "gsap/Draggable";

gsap.registerPlugin(useGSAP, Draggable);

export { Draggable, gsap, useGSAP };
