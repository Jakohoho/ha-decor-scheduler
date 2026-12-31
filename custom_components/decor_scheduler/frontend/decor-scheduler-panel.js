// \0rolldown/runtime.js
var e = Object.defineProperty, t = (t, n) => {
	let r = Object.setPrototypeOf({}, null);
	for (var i in t) e(r, i, {
		get: t[i],
		enumerable: !0
	});
	return n & 1 || e(r, Symbol.toStringTag, { value: "Module" }), n & 2 ? r : Object.preventExtensions(r);
}, n = globalThis, r = n.ShadowRoot && (n.ShadyCSS === void 0 || n.ShadyCSS.nativeShadow) && "adoptedStyleSheets" in Document.prototype && "replace" in CSSStyleSheet.prototype, i = Symbol(), a = /* @__PURE__ */ new WeakMap(), o = class {
	constructor(e, t, n) {
		if (this._$cssResult$ = !0, n !== i) throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");
		this.cssText = e, this.t = t;
	}
	get styleSheet() {
		let e = this.o, t = this.t;
		if (r && e === void 0) {
			let n = t !== void 0 && t.length === 1;
			n && (e = a.get(t)), e === void 0 && ((this.o = e = new CSSStyleSheet()).replaceSync(this.cssText), n && a.set(t, e));
		}
		return e;
	}
	toString() {
		return this.cssText;
	}
}, s = (e) => new o(typeof e == "string" ? e : e + "", void 0, i), c = (e, ...t) => new o(e.length === 1 ? e[0] : t.reduce((t, n, r) => t + ((e) => {
	if (!0 === e._$cssResult$) return e.cssText;
	if (typeof e == "number") return e;
	throw Error("Value passed to 'css' function must be a 'css' function result: " + e + ". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.");
})(n) + e[r + 1], e[0]), e, i), l = (e, t) => {
	if (r) e.adoptedStyleSheets = t.map((e) => e instanceof CSSStyleSheet ? e : e.styleSheet);
	else for (let r of t) {
		let t = document.createElement("style"), i = n.litNonce;
		i !== void 0 && t.setAttribute("nonce", i), t.textContent = r.cssText, e.appendChild(t);
	}
}, u = r ? (e) => e : (e) => e instanceof CSSStyleSheet ? ((e) => {
	let t = "";
	for (let n of e.cssRules) t += n.cssText;
	return s(t);
})(e) : e, { is: d, defineProperty: f, getOwnPropertyDescriptor: p, getOwnPropertyNames: m, getOwnPropertySymbols: ee, getPrototypeOf: te } = Object, ne = globalThis, re = ne.trustedTypes, ie = re ? re.emptyScript : "", ae = ne.reactiveElementPolyfillSupport, oe = (e, t) => e, se = {
	toAttribute(e, t) {
		switch (t) {
			case Boolean:
				e = e ? ie : null;
				break;
			case Object:
			case Array: e = e == null ? e : JSON.stringify(e);
		}
		return e;
	},
	fromAttribute(e, t) {
		let n = e;
		switch (t) {
			case Boolean:
				n = e !== null;
				break;
			case Number:
				n = e === null ? null : Number(e);
				break;
			case Object:
			case Array: try {
				n = JSON.parse(e);
			} catch {
				n = null;
			}
		}
		return n;
	}
}, ce = (e, t) => !d(e, t), le = {
	attribute: !0,
	type: String,
	converter: se,
	reflect: !1,
	useDefault: !1,
	hasChanged: ce
};
Symbol.metadata ??= Symbol("metadata"), ne.litPropertyMetadata ??= /* @__PURE__ */ new WeakMap();
var ue = class extends HTMLElement {
	static addInitializer(e) {
		this._$Ei(), (this.l ??= []).push(e);
	}
	static get observedAttributes() {
		return this.finalize(), this._$Eh && [...this._$Eh.keys()];
	}
	static createProperty(e, t = le) {
		if (t.state && (t.attribute = !1), this._$Ei(), this.prototype.hasOwnProperty(e) && ((t = Object.create(t)).wrapped = !0), this.elementProperties.set(e, t), !t.noAccessor) {
			let n = Symbol(), r = this.getPropertyDescriptor(e, n, t);
			r !== void 0 && f(this.prototype, e, r);
		}
	}
	static getPropertyDescriptor(e, t, n) {
		let { get: r, set: i } = p(this.prototype, e) ?? {
			get() {
				return this[t];
			},
			set(e) {
				this[t] = e;
			}
		};
		return {
			get: r,
			set(t) {
				let a = r?.call(this);
				i?.call(this, t), this.requestUpdate(e, a, n);
			},
			configurable: !0,
			enumerable: !0
		};
	}
	static getPropertyOptions(e) {
		return this.elementProperties.get(e) ?? le;
	}
	static _$Ei() {
		if (this.hasOwnProperty(oe("elementProperties"))) return;
		let e = te(this);
		e.finalize(), e.l !== void 0 && (this.l = [...e.l]), this.elementProperties = new Map(e.elementProperties);
	}
	static finalize() {
		if (this.hasOwnProperty(oe("finalized"))) return;
		if (this.finalized = !0, this._$Ei(), this.hasOwnProperty(oe("properties"))) {
			let e = this.properties, t = [...m(e), ...ee(e)];
			for (let n of t) this.createProperty(n, e[n]);
		}
		let e = this[Symbol.metadata];
		if (e !== null) {
			let t = litPropertyMetadata.get(e);
			if (t !== void 0) for (let [e, n] of t) this.elementProperties.set(e, n);
		}
		this._$Eh = /* @__PURE__ */ new Map();
		for (let [e, t] of this.elementProperties) {
			let n = this._$Eu(e, t);
			n !== void 0 && this._$Eh.set(n, e);
		}
		this.elementStyles = this.finalizeStyles(this.styles);
	}
	static finalizeStyles(e) {
		let t = [];
		if (Array.isArray(e)) {
			let n = new Set(e.flat(1 / 0).reverse());
			for (let e of n) t.unshift(u(e));
		} else e !== void 0 && t.push(u(e));
		return t;
	}
	static _$Eu(e, t) {
		let n = t.attribute;
		return !1 === n ? void 0 : typeof n == "string" ? n : typeof e == "string" ? e.toLowerCase() : void 0;
	}
	constructor() {
		super(), this._$Ep = void 0, this.isUpdatePending = !1, this.hasUpdated = !1, this._$Em = null, this._$Ev();
	}
	_$Ev() {
		this._$ES = new Promise((e) => this.enableUpdating = e), this._$AL = /* @__PURE__ */ new Map(), this._$E_(), this.requestUpdate(), this.constructor.l?.forEach((e) => e(this));
	}
	addController(e) {
		(this._$EO ??= /* @__PURE__ */ new Set()).add(e), this.renderRoot !== void 0 && this.isConnected && e.hostConnected?.();
	}
	removeController(e) {
		this._$EO?.delete(e);
	}
	_$E_() {
		let e = /* @__PURE__ */ new Map(), t = this.constructor.elementProperties;
		for (let n of t.keys()) this.hasOwnProperty(n) && (e.set(n, this[n]), delete this[n]);
		e.size > 0 && (this._$Ep = e);
	}
	createRenderRoot() {
		let e = this.shadowRoot ?? this.attachShadow(this.constructor.shadowRootOptions);
		return l(e, this.constructor.elementStyles), e;
	}
	connectedCallback() {
		this.renderRoot ??= this.createRenderRoot(), this.enableUpdating(!0), this._$EO?.forEach((e) => e.hostConnected?.());
	}
	enableUpdating(e) {}
	disconnectedCallback() {
		this._$EO?.forEach((e) => e.hostDisconnected?.());
	}
	attributeChangedCallback(e, t, n) {
		this._$AK(e, n);
	}
	_$ET(e, t) {
		let n = this.constructor.elementProperties.get(e), r = this.constructor._$Eu(e, n);
		if (r !== void 0 && !0 === n.reflect) {
			let i = (n.converter?.toAttribute === void 0 ? se : n.converter).toAttribute(t, n.type);
			this._$Em = e, i == null ? this.removeAttribute(r) : this.setAttribute(r, i), this._$Em = null;
		}
	}
	_$AK(e, t) {
		let n = this.constructor, r = n._$Eh.get(e);
		if (r !== void 0 && this._$Em !== r) {
			let e = n.getPropertyOptions(r), i = typeof e.converter == "function" ? { fromAttribute: e.converter } : e.converter?.fromAttribute === void 0 ? se : e.converter;
			this._$Em = r;
			let a = i.fromAttribute(t, e.type);
			this[r] = a ?? this._$Ej?.get(r) ?? a, this._$Em = null;
		}
	}
	requestUpdate(e, t, n, r = !1, i) {
		if (e !== void 0) {
			let a = this.constructor;
			if (!1 === r && (i = this[e]), n ??= a.getPropertyOptions(e), !((n.hasChanged ?? ce)(i, t) || n.useDefault && n.reflect && i === this._$Ej?.get(e) && !this.hasAttribute(a._$Eu(e, n)))) return;
			this.C(e, t, n);
		}
		!1 === this.isUpdatePending && (this._$ES = this._$EP());
	}
	C(e, t, { useDefault: n, reflect: r, wrapped: i }, a) {
		n && !(this._$Ej ??= /* @__PURE__ */ new Map()).has(e) && (this._$Ej.set(e, a ?? t ?? this[e]), !0 !== i || a !== void 0) || (this._$AL.has(e) || (this.hasUpdated || n || (t = void 0), this._$AL.set(e, t)), !0 === r && this._$Em !== e && (this._$Eq ??= /* @__PURE__ */ new Set()).add(e));
	}
	async _$EP() {
		this.isUpdatePending = !0;
		try {
			await this._$ES;
		} catch (e) {
			Promise.reject(e);
		}
		let e = this.scheduleUpdate();
		return e != null && await e, !this.isUpdatePending;
	}
	scheduleUpdate() {
		return this.performUpdate();
	}
	performUpdate() {
		if (!this.isUpdatePending) return;
		if (!this.hasUpdated) {
			if (this.renderRoot ??= this.createRenderRoot(), this._$Ep) {
				for (let [e, t] of this._$Ep) this[e] = t;
				this._$Ep = void 0;
			}
			let e = this.constructor.elementProperties;
			if (e.size > 0) for (let [t, n] of e) {
				let { wrapped: e } = n, r = this[t];
				!0 !== e || this._$AL.has(t) || r === void 0 || this.C(t, void 0, n, r);
			}
		}
		let e = !1, t = this._$AL;
		try {
			e = this.shouldUpdate(t), e ? (this.willUpdate(t), this._$EO?.forEach((e) => e.hostUpdate?.()), this.update(t)) : this._$EM();
		} catch (t) {
			throw e = !1, this._$EM(), t;
		}
		e && this._$AE(t);
	}
	willUpdate(e) {}
	_$AE(e) {
		this._$EO?.forEach((e) => e.hostUpdated?.()), this.hasUpdated || (this.hasUpdated = !0, this.firstUpdated(e)), this.updated(e);
	}
	_$EM() {
		this._$AL = /* @__PURE__ */ new Map(), this.isUpdatePending = !1;
	}
	get updateComplete() {
		return this.getUpdateComplete();
	}
	getUpdateComplete() {
		return this._$ES;
	}
	shouldUpdate(e) {
		return !0;
	}
	update(e) {
		this._$Eq &&= this._$Eq.forEach((e) => this._$ET(e, this[e])), this._$EM();
	}
	updated(e) {}
	firstUpdated(e) {}
};
ue.elementStyles = [], ue.shadowRootOptions = { mode: "open" }, ue[oe("elementProperties")] = /* @__PURE__ */ new Map(), ue[oe("finalized")] = /* @__PURE__ */ new Map(), ae?.({ ReactiveElement: ue }), (ne.reactiveElementVersions ??= []).push("2.1.2");
// node_modules/lit-html/lit-html.js
var de = globalThis, fe = (e) => e, pe = de.trustedTypes, me = pe ? pe.createPolicy("lit-html", { createHTML: (e) => e }) : void 0, he = "$lit$", h = `lit$${Math.random().toFixed(9).slice(2)}$`, ge = "?" + h, _e = `<${ge}>`, g = document, ve = () => g.createComment(""), ye = (e) => e === null || typeof e != "object" && typeof e != "function", be = Array.isArray, xe = (e) => be(e) || typeof e?.[Symbol.iterator] == "function", Se = "[ 	\n\f\r]", Ce = /<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g, we = /-->/g, Te = />/g, _ = RegExp(`>|${Se}(?:([^\\s"'>=/]+)(${Se}*=${Se}*(?:[^ \t\n\f\r"'\`<>=]|("|')|))|$)`, "g"), Ee = /'/g, De = /"/g, Oe = /^(?:script|style|textarea|title)$/i, ke = (e) => (t, ...n) => ({
	_$litType$: e,
	strings: t,
	values: n
}), v = ke(1), Ae = ke(2), y = Symbol.for("lit-noChange"), b = Symbol.for("lit-nothing"), je = /* @__PURE__ */ new WeakMap(), x = g.createTreeWalker(g, 129);
function Me(e, t) {
	if (!be(e) || !e.hasOwnProperty("raw")) throw Error("invalid template strings array");
	return me === void 0 ? t : me.createHTML(t);
}
var Ne = (e, t) => {
	let n = e.length - 1, r = [], i, a = t === 2 ? "<svg>" : t === 3 ? "<math>" : "", o = Ce;
	for (let t = 0; t < n; t++) {
		let n = e[t], s, c, l = -1, u = 0;
		for (; u < n.length && (o.lastIndex = u, c = o.exec(n), c !== null);) u = o.lastIndex, o === Ce ? c[1] === "!--" ? o = we : c[1] === void 0 ? c[2] === void 0 ? c[3] !== void 0 && (o = _) : (Oe.test(c[2]) && (i = RegExp("</" + c[2], "g")), o = _) : o = Te : o === _ ? c[0] === ">" ? (o = i ?? Ce, l = -1) : c[1] === void 0 ? l = -2 : (l = o.lastIndex - c[2].length, s = c[1], o = c[3] === void 0 ? _ : c[3] === "\"" ? De : Ee) : o === De || o === Ee ? o = _ : o === we || o === Te ? o = Ce : (o = _, i = void 0);
		let d = o === _ && e[t + 1].startsWith("/>") ? " " : "";
		a += o === Ce ? n + _e : l >= 0 ? (r.push(s), n.slice(0, l) + he + n.slice(l) + h + d) : n + h + (l === -2 ? t : d);
	}
	return [Me(e, a + (e[n] || "<?>") + (t === 2 ? "</svg>" : t === 3 ? "</math>" : "")), r];
}, Pe = class e {
	constructor({ strings: t, _$litType$: n }, r) {
		let i;
		this.parts = [];
		let a = 0, o = 0, s = t.length - 1, c = this.parts, [l, u] = Ne(t, n);
		if (this.el = e.createElement(l, r), x.currentNode = this.el.content, n === 2 || n === 3) {
			let e = this.el.content.firstChild;
			e.replaceWith(...e.childNodes);
		}
		for (; (i = x.nextNode()) !== null && c.length < s;) {
			if (i.nodeType === 1) {
				if (i.hasAttributes()) for (let e of i.getAttributeNames()) if (e.endsWith(he)) {
					let t = u[o++], n = i.getAttribute(e).split(h), r = /([.?@])?(.*)/.exec(t);
					c.push({
						type: 1,
						index: a,
						name: r[2],
						strings: n,
						ctor: r[1] === "." ? Re : r[1] === "?" ? ze : r[1] === "@" ? Be : Le
					}), i.removeAttribute(e);
				} else e.startsWith(h) && (c.push({
					type: 6,
					index: a
				}), i.removeAttribute(e));
				if (Oe.test(i.tagName)) {
					let e = i.textContent.split(h), t = e.length - 1;
					if (t > 0) {
						i.textContent = pe ? pe.emptyScript : "";
						for (let n = 0; n < t; n++) i.append(e[n], ve()), x.nextNode(), c.push({
							type: 2,
							index: ++a
						});
						i.append(e[t], ve());
					}
				}
			} else if (i.nodeType === 8) {
				if (i.data === ge) c.push({
					type: 2,
					index: a
				});
				else {
					let e = -1;
					for (; (e = i.data.indexOf(h, e + 1)) !== -1;) c.push({
						type: 7,
						index: a
					}), e += h.length - 1;
				}
			}
			a++;
		}
	}
	static createElement(e, t) {
		let n = g.createElement("template");
		return n.innerHTML = e, n;
	}
};
function S(e, t, n = e, r) {
	if (t === y) return t;
	let i = r === void 0 ? n._$Cl : n._$Co?.[r], a = ye(t) ? void 0 : t._$litDirective$;
	return i?.constructor !== a && (i?._$AO?.(!1), a === void 0 ? i = void 0 : (i = new a(e), i._$AT(e, n, r)), r === void 0 ? n._$Cl = i : (n._$Co ??= [])[r] = i), i !== void 0 && (t = S(e, i._$AS(e, t.values), i, r)), t;
}
var Fe = class {
	constructor(e, t) {
		this._$AV = [], this._$AN = void 0, this._$AD = e, this._$AM = t;
	}
	get parentNode() {
		return this._$AM.parentNode;
	}
	get _$AU() {
		return this._$AM._$AU;
	}
	u(e) {
		let { el: { content: t }, parts: n } = this._$AD, r = (e?.creationScope ?? g).importNode(t, !0);
		x.currentNode = r;
		let i = x.nextNode(), a = 0, o = 0, s = n[0];
		for (; s !== void 0;) {
			if (a === s.index) {
				let t;
				s.type === 2 ? t = new Ie(i, i.nextSibling, this, e) : s.type === 1 ? t = new s.ctor(i, s.name, s.strings, this, e) : s.type === 6 && (t = new Ve(i, this, e)), this._$AV.push(t), s = n[++o];
			}
			a !== s?.index && (i = x.nextNode(), a++);
		}
		return x.currentNode = g, r;
	}
	p(e) {
		let t = 0;
		for (let n of this._$AV) n !== void 0 && (n.strings === void 0 ? n._$AI(e[t]) : (n._$AI(e, n, t), t += n.strings.length - 2)), t++;
	}
}, Ie = class e {
	get _$AU() {
		return this._$AM?._$AU ?? this._$Cv;
	}
	constructor(e, t, n, r) {
		this.type = 2, this._$AH = b, this._$AN = void 0, this._$AA = e, this._$AB = t, this._$AM = n, this.options = r, this._$Cv = r?.isConnected ?? !0;
	}
	get parentNode() {
		let e = this._$AA.parentNode, t = this._$AM;
		return t !== void 0 && e?.nodeType === 11 && (e = t.parentNode), e;
	}
	get startNode() {
		return this._$AA;
	}
	get endNode() {
		return this._$AB;
	}
	_$AI(e, t = this) {
		e = S(this, e, t), ye(e) ? e === b || e == null || e === "" ? (this._$AH !== b && this._$AR(), this._$AH = b) : e !== this._$AH && e !== y && this._(e) : e._$litType$ === void 0 ? e.nodeType === void 0 ? xe(e) ? this.k(e) : this._(e) : this.T(e) : this.$(e);
	}
	O(e) {
		return this._$AA.parentNode.insertBefore(e, this._$AB);
	}
	T(e) {
		this._$AH !== e && (this._$AR(), this._$AH = this.O(e));
	}
	_(e) {
		this._$AH !== b && ye(this._$AH) ? this._$AA.nextSibling.data = e : this.T(g.createTextNode(e)), this._$AH = e;
	}
	$(e) {
		let { values: t, _$litType$: n } = e, r = typeof n == "number" ? this._$AC(e) : (n.el === void 0 && (n.el = Pe.createElement(Me(n.h, n.h[0]), this.options)), n);
		if (this._$AH?._$AD === r) this._$AH.p(t);
		else {
			let e = new Fe(r, this), n = e.u(this.options);
			e.p(t), this.T(n), this._$AH = e;
		}
	}
	_$AC(e) {
		let t = je.get(e.strings);
		return t === void 0 && je.set(e.strings, t = new Pe(e)), t;
	}
	k(t) {
		be(this._$AH) || (this._$AH = [], this._$AR());
		let n = this._$AH, r, i = 0;
		for (let a of t) i === n.length ? n.push(r = new e(this.O(ve()), this.O(ve()), this, this.options)) : r = n[i], r._$AI(a), i++;
		i < n.length && (this._$AR(r && r._$AB.nextSibling, i), n.length = i);
	}
	_$AR(e = this._$AA.nextSibling, t) {
		for (this._$AP?.(!1, !0, t); e !== this._$AB;) {
			let t = fe(e).nextSibling;
			fe(e).remove(), e = t;
		}
	}
	setConnected(e) {
		this._$AM === void 0 && (this._$Cv = e, this._$AP?.(e));
	}
}, Le = class {
	get tagName() {
		return this.element.tagName;
	}
	get _$AU() {
		return this._$AM._$AU;
	}
	constructor(e, t, n, r, i) {
		this.type = 1, this._$AH = b, this._$AN = void 0, this.element = e, this.name = t, this._$AM = r, this.options = i, n.length > 2 || n[0] !== "" || n[1] !== "" ? (this._$AH = Array(n.length - 1).fill(/* @__PURE__ */ new String()), this.strings = n) : this._$AH = b;
	}
	_$AI(e, t = this, n, r) {
		let i = this.strings, a = !1;
		if (i === void 0) e = S(this, e, t, 0), a = !ye(e) || e !== this._$AH && e !== y, a && (this._$AH = e);
		else {
			let r = e, o, s;
			for (e = i[0], o = 0; o < i.length - 1; o++) s = S(this, r[n + o], t, o), s === y && (s = this._$AH[o]), a ||= !ye(s) || s !== this._$AH[o], s === b ? e = b : e !== b && (e += (s ?? "") + i[o + 1]), this._$AH[o] = s;
		}
		a && !r && this.j(e);
	}
	j(e) {
		e === b ? this.element.removeAttribute(this.name) : this.element.setAttribute(this.name, e ?? "");
	}
}, Re = class extends Le {
	constructor() {
		super(...arguments), this.type = 3;
	}
	j(e) {
		this.element[this.name] = e === b ? void 0 : e;
	}
}, ze = class extends Le {
	constructor() {
		super(...arguments), this.type = 4;
	}
	j(e) {
		this.element.toggleAttribute(this.name, !!e && e !== b);
	}
}, Be = class extends Le {
	constructor(e, t, n, r, i) {
		super(e, t, n, r, i), this.type = 5;
	}
	_$AI(e, t = this) {
		if ((e = S(this, e, t, 0) ?? b) === y) return;
		let n = this._$AH, r = e === b && n !== b || e.capture !== n.capture || e.once !== n.once || e.passive !== n.passive, i = e !== b && (n === b || r);
		r && this.element.removeEventListener(this.name, this, n), i && this.element.addEventListener(this.name, this, e), this._$AH = e;
	}
	handleEvent(e) {
		typeof this._$AH == "function" ? this._$AH.call(this.options?.host ?? this.element, e) : this._$AH.handleEvent(e);
	}
}, Ve = class {
	constructor(e, t, n) {
		this.element = e, this.type = 6, this._$AN = void 0, this._$AM = t, this.options = n;
	}
	get _$AU() {
		return this._$AM._$AU;
	}
	_$AI(e) {
		S(this, e);
	}
}, He = {
	M: he,
	P: h,
	A: ge,
	C: 1,
	L: Ne,
	R: Fe,
	D: xe,
	V: S,
	I: Ie,
	H: Le,
	N: ze,
	U: Be,
	B: Re,
	F: Ve
};
(0, de.litHtmlPolyfillSupport)?.(Pe, Ie), (de.litHtmlVersions ??= []).push("3.3.3");
var Ue = (e, t, n) => {
	let r = n?.renderBefore ?? t, i = r._$litPart$;
	if (i === void 0) {
		let e = n?.renderBefore ?? null;
		r._$litPart$ = i = new Ie(t.insertBefore(ve(), e), e, void 0, n ?? {});
	}
	return i._$AI(e), i;
}, We = globalThis, C = class extends ue {
	constructor() {
		super(...arguments), this.renderOptions = { host: this }, this._$Do = void 0;
	}
	createRenderRoot() {
		let e = super.createRenderRoot();
		return this.renderOptions.renderBefore ??= e.firstChild, e;
	}
	update(e) {
		let t = this.render();
		this.hasUpdated || (this.renderOptions.isConnected = this.isConnected), super.update(e), this._$Do = Ue(t, this.renderRoot, this.renderOptions);
	}
	connectedCallback() {
		super.connectedCallback(), this._$Do?.setConnected(!0);
	}
	disconnectedCallback() {
		super.disconnectedCallback(), this._$Do?.setConnected(!1);
	}
	render() {
		return y;
	}
};
C._$litElement$ = !0, C.finalized = !0, We.litElementHydrateSupport?.({ LitElement: C }), (0, We.litElementPolyfillSupport)?.({ LitElement: C }), (We.litElementVersions ??= []).push("4.2.2");
// node_modules/@lit/reactive-element/decorators/custom-element.js
var w = (e) => (t, n) => {
	n === void 0 ? customElements.define(e, t) : n.addInitializer(() => {
		customElements.define(e, t);
	});
}, Ge = {
	attribute: !0,
	type: String,
	converter: se,
	reflect: !1,
	hasChanged: ce
}, Ke = (e = Ge, t, n) => {
	let { kind: r, metadata: i } = n, a = globalThis.litPropertyMetadata.get(i);
	if (a === void 0 && globalThis.litPropertyMetadata.set(i, a = /* @__PURE__ */ new Map()), r === "setter" && ((e = Object.create(e)).wrapped = !0), a.set(n.name, e), r === "accessor") {
		let { name: r } = n;
		return {
			set(n) {
				let i = t.get.call(this);
				t.set.call(this, n), this.requestUpdate(r, i, e, !0, n);
			},
			init(t) {
				return t !== void 0 && this.C(r, void 0, e, t), t;
			}
		};
	}
	if (r === "setter") {
		let { name: r } = n;
		return function(n) {
			let i = this[r];
			t.call(this, n), this.requestUpdate(r, i, e, !0, n);
		};
	}
	throw Error("Unsupported decorator location: " + r);
};
function T(e) {
	return (t, n) => typeof n == "object" ? Ke(e, t, n) : ((e, t, n) => {
		let r = t.hasOwnProperty(n);
		return t.constructor.createProperty(n, e), r ? Object.getOwnPropertyDescriptor(t, n) : void 0;
	})(e, t, n);
}
// node_modules/@lit/reactive-element/decorators/state.js
function E(e) {
	return T({
		...e,
		state: !0,
		attribute: !1
	});
}
// node_modules/@lit/reactive-element/decorators/base.js
var qe = (e, t, n) => (n.configurable = !0, n.enumerable = !0, Reflect.decorate && typeof t != "object" && Object.defineProperty(e, t, n), n);
// node_modules/@lit/reactive-element/decorators/query.js
function Je(e, t) {
	return (n, r, i) => {
		let a = (t) => t.renderRoot?.querySelector(e) ?? null;
		if (t) {
			let { get: e, set: t } = typeof r == "object" ? n : i ?? (() => {
				let e = Symbol();
				return {
					get() {
						return this[e];
					},
					set(t) {
						this[e] = t;
					}
				};
			})();
			return qe(n, r, { get() {
				let n = e.call(this);
				return n === void 0 && (n = a(this), (n !== null || this.hasUpdated) && t.call(this, n)), n;
			} });
		}
		return qe(n, r, { get() {
			return a(this);
		} });
	};
}
// \0@oxc-project+runtime@0.161.0/helpers/esm/decorate.js
function D(e, t, n, r) {
	var i = arguments.length, a = i < 3 ? t : r === null ? r = Object.getOwnPropertyDescriptor(t, n) : r, o;
	if (typeof Reflect == "object" && typeof Reflect.decorate == "function") a = Reflect.decorate(e, t, n, r);
	else for (var s = e.length - 1; s >= 0; s--) (o = e[s]) && (a = (i < 3 ? o(a) : i > 3 ? o(t, n, a) : o(t, n)) || a);
	return i > 3 && a && Object.defineProperty(t, n, a), a;
}
// src/components/base.ts
var O = class extends C {};
D([T({ attribute: !1 })], O.prototype, "ctx", void 0);
// node_modules/@mdi/js/mdi.js
var Ye = "M12,2L1,21H23M12,6L19.53,19H4.47M11,10V14H13V10M11,16V18H13V16", Xe = "M20 21H4V10H6V19H18V10H20V21M3 3H21V9H3V3M9.5 11H14.5C14.78 11 15 11.22 15 11.5V13H9V11.5C9 11.22 9.22 11 9.5 11M5 5V7H19V5H5Z", Ze = "M11,4H13V16L18.5,10.5L19.92,11.92L12,19.84L4.08,11.92L5.5,10.5L11,16V4Z", Qe = "M13,20H11V8L5.5,13.5L4.08,12.08L12,4.16L19.92,12.08L18.5,13.5L13,8V20Z", $e = "M12 12H17V17H12V12M19 3H18V1H16V3H8V1H6V3H5C3.9 3 3 3.9 3 5V19C3 20.1 3.9 21 5 21H19C20.1 21 21 20.1 21 19V5C21 3.9 20.1 3 19 3M19 5V7H5V5H19M5 19V9H19V19H5Z", et = "M21,7L9,19L3.5,13.5L4.91,12.09L9,16.17L19.59,5.59L21,7Z", tt = "M7.41,8.58L12,13.17L16.59,8.58L18,10L12,16L6,10L7.41,8.58Z", nt = "M15.41,16.58L10.83,12L15.41,7.41L14,6L8,12L14,18L15.41,16.58Z", rt = "M8.59,16.58L13.17,12L8.59,7.41L10,6L16,12L10,18L8.59,16.58Z", it = "M12,20A8,8 0 0,0 20,12A8,8 0 0,0 12,4A8,8 0 0,0 4,12A8,8 0 0,0 12,20M12,2A10,10 0 0,1 22,12A10,10 0 0,1 12,22C6.47,22 2,17.5 2,12A10,10 0 0,1 12,2M12.5,7V12.25L17,14.92L16.25,16.15L11,13V7H12.5Z", at = "M19,6.41L17.59,5L12,10.59L6.41,5L5,6.41L10.59,12L5,17.59L6.41,19L12,13.41L17.59,19L19,17.59L13.41,12L19,6.41Z", ot = "M12,20C7.59,20 4,16.41 4,12C4,7.59 7.59,4 12,4C16.41,4 20,7.59 20,12C20,16.41 16.41,20 12,20M12,2C6.47,2 2,6.47 2,12C2,17.53 6.47,22 12,22C17.53,22 22,17.53 22,12C22,6.47 17.53,2 12,2M14.59,8L12,10.59L9.41,8L8,9.41L10.59,12L8,14.59L9.41,16L12,13.41L14.59,16L16,14.59L13.41,12L16,9.41L14.59,8Z", st = "M12,15.5A3.5,3.5 0 0,1 8.5,12A3.5,3.5 0 0,1 12,8.5A3.5,3.5 0 0,1 15.5,12A3.5,3.5 0 0,1 12,15.5M19.43,12.97C19.47,12.65 19.5,12.33 19.5,12C19.5,11.67 19.47,11.34 19.43,11L21.54,9.37C21.73,9.22 21.78,8.95 21.66,8.73L19.66,5.27C19.54,5.05 19.27,4.96 19.05,5.05L16.56,6.05C16.04,5.66 15.5,5.32 14.87,5.07L14.5,2.42C14.46,2.18 14.25,2 14,2H10C9.75,2 9.54,2.18 9.5,2.42L9.13,5.07C8.5,5.32 7.96,5.66 7.44,6.05L4.95,5.05C4.73,4.96 4.46,5.05 4.34,5.27L2.34,8.73C2.21,8.95 2.27,9.22 2.46,9.37L4.57,11C4.53,11.34 4.5,11.67 4.5,12C4.5,12.33 4.53,12.65 4.57,12.97L2.46,14.63C2.27,14.78 2.21,15.05 2.34,15.27L4.34,18.73C4.46,18.95 4.73,19.03 4.95,18.95L7.44,17.94C7.96,18.34 8.5,18.68 9.13,18.93L9.5,21.58C9.54,21.82 9.75,22 10,22H14C14.25,22 14.46,21.82 14.5,21.58L14.87,18.93C15.5,18.67 16.04,18.34 16.56,17.94L19.05,18.95C19.27,19.03 19.54,18.95 19.66,18.73L21.66,15.27C21.78,15.05 21.73,14.78 21.54,14.63L19.43,12.97Z", ct = "M19,21H8V7H19M19,5H8A2,2 0 0,0 6,7V21A2,2 0 0,0 8,23H19A2,2 0 0,0 21,21V7A2,2 0 0,0 19,5M16,1H4A2,2 0 0,0 2,3V17H4V3H16V1Z", lt = "M19,4H15.5L14.5,3H9.5L8.5,4H5V6H19M6,19A2,2 0 0,0 8,21H16A2,2 0 0,0 18,19V7H6V19Z", ut = "M12,2A10,10 0 0,1 22,12A10,10 0 0,1 12,22A10,10 0 0,1 2,12A10,10 0 0,1 12,2M12,4A8,8 0 0,0 4,12A8,8 0 0,0 12,20A8,8 0 0,0 20,12A8,8 0 0,0 12,4M12,10.5A1.5,1.5 0 0,1 13.5,12A1.5,1.5 0 0,1 12,13.5A1.5,1.5 0 0,1 10.5,12A1.5,1.5 0 0,1 12,10.5M7.5,10.5A1.5,1.5 0 0,1 9,12A1.5,1.5 0 0,1 7.5,13.5A1.5,1.5 0 0,1 6,12A1.5,1.5 0 0,1 7.5,10.5M16.5,10.5A1.5,1.5 0 0,1 18,12A1.5,1.5 0 0,1 16.5,13.5A1.5,1.5 0 0,1 15,12A1.5,1.5 0 0,1 16.5,10.5Z", dt = "M12,16A2,2 0 0,1 14,18A2,2 0 0,1 12,20A2,2 0 0,1 10,18A2,2 0 0,1 12,16M12,10A2,2 0 0,1 14,12A2,2 0 0,1 12,14A2,2 0 0,1 10,12A2,2 0 0,1 12,10M12,4A2,2 0 0,1 14,6A2,2 0 0,1 12,8A2,2 0 0,1 10,6A2,2 0 0,1 12,4Z", ft = "M19.5,14.5A7.5,7.5 0 0,1 12,22A7.5,7.5 0 0,1 4.5,14.5C4.5,10.36 7.86,2 12,2C16.14,2 19.5,10.36 19.5,14.5Z", pt = "M6,13H18V11H6M3,6V8H21V6M10,18H14V16H10V18Z", mt = "M8.66,13.07C6.92,13.07 5.5,11.66 5.5,9.93C5.5,9.22 5.76,8.54 6.19,8C5.77,7.46 5.5,6.78 5.5,6.07C5.5,4.34 6.93,2.93 8.66,2.93L9.09,2.96C9.56,1.81 10.69,1 12,1C13.31,1 14.44,1.81 14.91,2.96L15.34,2.93C17.07,2.93 18.5,4.34 18.5,6.07C18.5,6.78 18.24,7.46 17.81,8C18.23,8.54 18.5,9.22 18.5,9.93C18.5,11.66 17.07,13.07 15.34,13.07L14.91,13.04C14.44,14.19 13.31,15 12,15C10.69,15 9.56,14.19 9.09,13.04L8.66,13.07M12,13C12.62,13 13.12,12.5 13.14,11.9L13.03,10.81C12.71,10.93 12.36,11 12,11C11.64,11 11.3,10.93 11,10.81L10.86,11.9C10.88,12.5 11.38,13 12,13M15.34,11.07C15.97,11.07 16.5,10.56 16.5,9.92C16.5,9.5 16.23,9.08 15.83,8.89L14.95,8.47C14.83,9.21 14.44,9.85 13.89,10.3L14.7,10.87C14.88,11 15.1,11.07 15.34,11.07M14.69,5.13L13.87,5.69C14.43,6.14 14.82,6.78 14.94,7.5L15.82,7.1C16.23,6.9 16.5,6.5 16.5,6.07C16.5,5.44 15.97,4.93 15.34,4.93C15.11,4.93 14.89,5 14.69,5.13M12,3C11.38,3 10.88,3.5 10.86,4.1L11,5.19C11.3,5.07 11.64,5 12,5C12.36,5 12.71,5.07 13.03,5.19L13.14,4.1C13.12,3.5 12.62,3 12,3M8.66,4.93C8.03,4.93 7.5,5.44 7.5,6.07C7.5,6.5 7.77,6.9 8.17,7.1L9.05,7.5C9.17,6.78 9.56,6.14 10.11,5.69L9.3,5.13C9.12,5 8.9,4.93 8.66,4.93M8.17,8.9C7.77,9.1 7.5,9.5 7.5,9.92C7.5,10.55 8.03,11.06 8.66,11.06C8.89,11.06 9.11,11 9.31,10.86L10.12,10.31C9.56,9.86 9.17,9.22 9.05,8.5L8.17,8.9M12,22A9,9 0 0,1 3,13A9,9 0 0,1 12,22A9,9 0 0,1 21,13A9,9 0 0,1 12,22M14.44,19.56C16.34,18.85 17.85,17.34 18.56,15.44C16.66,16.14 15.15,17.66 14.44,19.56M5.44,15.44C6.15,17.34 7.66,18.85 9.56,19.56C8.86,17.66 7.34,16.15 5.44,15.44Z", ht = "M20,18H4V8H20M20,6H12L10,4H4C2.89,4 2,4.89 2,6V18A2,2 0 0,0 4,20H20A2,2 0 0,0 22,18V8C22,6.89 21.1,6 20,6Z", gt = "M7,5H21V7H7V5M7,13V11H21V13H7M4,4.5A1.5,1.5 0 0,1 5.5,6A1.5,1.5 0 0,1 4,7.5A1.5,1.5 0 0,1 2.5,6A1.5,1.5 0 0,1 4,4.5M4,10.5A1.5,1.5 0 0,1 5.5,12A1.5,1.5 0 0,1 4,13.5A1.5,1.5 0 0,1 2.5,12A1.5,1.5 0 0,1 4,10.5M7,19V17H21V19H7M4,16.5A1.5,1.5 0 0,1 5.5,18A1.5,1.5 0 0,1 4,19.5A1.5,1.5 0 0,1 2.5,18A1.5,1.5 0 0,1 4,16.5Z", _t = "M12 2C7.03 2 3 6.03 3 11V22L6 19L9 22L12 19L15 22L18 19L21 22V11C21 6.03 16.97 2 12 2M19 17.17L18 16.17L16.59 17.59L15 19.17L13.41 17.59L12 16.17L10.59 17.59L9 19.17L7.41 17.59L6 16.17L5 17.17V11C5 7.14 8.14 4 12 4S19 7.14 19 11V17.17M11 10C11 11.11 10.11 12 9 12S7 11.11 7 10 7.9 8 9 8 11 8.9 11 10M17 10C17 11.11 16.11 12 15 12S13 11.11 13 10 13.9 8 15 8 17 8.9 17 10Z", vt = "M7.5,7L5.5,5H18.5L16.5,7M11,13V19H6V21H18V19H13V13L21,5V3H3V5L11,13Z", yt = "M13 24C9.74 24 6.81 22 5.6 19L2.57 11.37C2.26 10.58 3 9.79 3.81 10.05L4.6 10.31C5.16 10.5 5.62 10.92 5.84 11.47L7.25 15H8V3.25C8 2.56 8.56 2 9.25 2S10.5 2.56 10.5 3.25V12H11.5V1.25C11.5 .56 12.06 0 12.75 0S14 .56 14 1.25V12H15V2.75C15 2.06 15.56 1.5 16.25 1.5C16.94 1.5 17.5 2.06 17.5 2.75V12H18.5V5.75C18.5 5.06 19.06 4.5 19.75 4.5S21 5.06 21 5.75V16C21 20.42 17.42 24 13 24Z", bt = "M11,18H13V16H11V18M12,2A10,10 0 0,0 2,12A10,10 0 0,0 12,22A10,10 0 0,0 22,12A10,10 0 0,0 12,2M12,20C7.59,20 4,16.41 4,12C4,7.59 7.59,4 12,4C16.41,4 20,7.59 20,12C20,16.41 16.41,20 12,20M12,6A4,4 0 0,0 8,10H10A2,2 0 0,1 12,8A2,2 0 0,1 14,10C14,12 11,11.75 11,15H13C13,12.75 16,12.5 16,10A4,4 0 0,0 12,6Z", xt = "M13.5,8H12V13L16.28,15.54L17,14.33L13.5,12.25V8M13,3A9,9 0 0,0 4,12H1L4.96,16.03L9,12H6A7,7 0 0,1 13,5A7,7 0 0,1 20,12A7,7 0 0,1 13,19C11.07,19 9.32,18.21 8.06,16.94L6.64,18.36C8.27,20 10.5,21 13,21A9,9 0 0,0 22,12A9,9 0 0,0 13,3", St = "M18.6,6.62C21.58,6.62 24,9 24,12C24,14.96 21.58,17.37 18.6,17.37C17.15,17.37 15.8,16.81 14.78,15.8L12,13.34L9.17,15.85C8.2,16.82 6.84,17.38 5.4,17.38C2.42,17.38 0,14.96 0,12C0,9.04 2.42,6.62 5.4,6.62C6.84,6.62 8.2,7.18 9.22,8.2L12,10.66L14.83,8.15C15.8,7.18 17.16,6.62 18.6,6.62M7.8,14.39L10.5,12L7.84,9.65C7.16,8.97 6.31,8.62 5.4,8.62C3.53,8.62 2,10.13 2,12C2,13.87 3.53,15.38 5.4,15.38C6.31,15.38 7.16,15.03 7.8,14.39M16.2,9.61L13.5,12L16.16,14.35C16.84,15.03 17.7,15.38 18.6,15.38C20.47,15.38 22,13.87 22,12C22,10.13 20.47,8.62 18.6,8.62C17.69,8.62 16.84,8.97 16.2,9.61Z", Ct = "M11,9H13V7H11M12,20C7.59,20 4,16.41 4,12C4,7.59 7.59,4 12,4C16.41,4 20,7.59 20,12C20,16.41 16.41,20 12,20M12,2A10,10 0 0,0 2,12A10,10 0 0,0 12,22A10,10 0 0,0 22,12A10,10 0 0,0 12,2M11,17H13V11H11V17Z", wt = "M17,8C8,10 5.9,16.17 3.82,21.34L5.71,22L6.66,19.7C7.14,19.87 7.64,20 8,20C19,20 22,3 22,3C21,5 14,5.25 9,6.25C4,7.25 2,11.5 2,13.5C2,15.5 3.75,17.25 3.75,17.25C7,8 17,8 17,8Z", Tt = "M12,2A7,7 0 0,1 19,9C19,11.38 17.81,13.47 16,14.74V17A1,1 0 0,1 15,18H9A1,1 0 0,1 8,17V14.74C6.19,13.47 5,11.38 5,9A7,7 0 0,1 12,2M9,21V20H15V21A1,1 0 0,1 14,22H10A1,1 0 0,1 9,21M12,4A5,5 0 0,0 7,9C7,11.05 8.23,12.81 10,13.58V16H14V13.58C15.77,12.81 17,11.05 17,9A5,5 0 0,0 12,4Z", Et = "M9.5,3A6.5,6.5 0 0,1 16,9.5C16,11.11 15.41,12.59 14.44,13.73L14.71,14H15.5L20.5,19L19,20.5L14,15.5V14.71L13.73,14.44C12.59,15.41 11.11,16 9.5,16A6.5,6.5 0 0,1 3,9.5A6.5,6.5 0 0,1 9.5,3M9.5,5C7,5 5,7 5,9.5C5,12 7,14 9.5,14C12,14 14,12 14,9.5C14,7 12,5 9.5,5Z", Dt = "M3,6H21V8H3V6M3,11H21V13H3V11M3,16H21V18H3V16Z", Ot = "M14.53 1.45L13.45 2.53L15.05 4.13C15.27 4.38 15.38 4.67 15.38 5S15.27 5.64 15.05 5.86L11.5 9.47L12.5 10.55L16.13 6.94C16.66 6.35 16.92 5.7 16.92 5C16.92 4.3 16.66 3.64 16.13 3.05L14.53 1.45M10.55 3.47L9.47 4.55L10.08 5.11C10.3 5.33 10.41 5.63 10.41 6S10.3 6.67 10.08 6.89L9.47 7.45L10.55 8.53L11.11 7.92C11.64 7.33 11.91 6.69 11.91 6C11.91 5.28 11.64 4.63 11.11 4.03L10.55 3.47M21 5.06C20.31 5.06 19.67 5.33 19.08 5.86L13.45 11.5L14.53 12.5L20.11 6.94C20.36 6.69 20.66 6.56 21 6.56S21.64 6.69 21.89 6.94L22.5 7.55L23.53 6.47L22.97 5.86C22.38 5.33 21.72 5.06 21 5.06M7 8L2 22L16 17L7 8M19 11.06C18.3 11.06 17.66 11.33 17.06 11.86L15.47 13.45L16.55 14.53L18.14 12.94C18.39 12.69 18.67 12.56 19 12.56C19.33 12.56 19.63 12.69 19.88 12.94L21.5 14.53L22.55 13.5L20.95 11.86C20.36 11.33 19.7 11.06 19 11.06Z", kt = "M14,19H18V5H14M6,19H10V5H6V19Z", At = "M14.06,9L15,9.94L5.92,19H5V18.08L14.06,9M17.66,3C17.41,3 17.15,3.1 16.96,3.29L15.13,5.12L18.88,8.87L20.71,7.04C21.1,6.65 21.1,6 20.71,5.63L18.37,3.29C18.17,3.09 17.92,3 17.66,3M14.06,6.19L3,17.25V21H6.75L17.81,9.94L14.06,6.19Z", jt = "M8,5.14V19.14L19,12.14L8,5.14Z", Mt = "M19,13H13V19H11V13H5V11H11V5H13V11H19V13Z", Nt = "M16,7V3H14V7H10V3H8V7H8C7,7 6,8 6,9V14.5L9.5,18V21H14.5V18L18,14.5V9C18,8 17,7 16,7Z", Pt = "M13,3A9,9 0 0,0 4,12H1L4.89,15.89L4.96,16.03L9,12H6A7,7 0 0,1 13,5A7,7 0 0,1 20,12A7,7 0 0,1 13,19C11.07,19 9.32,18.21 8.06,16.94L6.64,18.36C8.27,20 10.5,21 13,21A9,9 0 0,0 22,12A9,9 0 0,0 13,3Z", Ft = "M20.79,13.95L18.46,14.57L16.46,13.44V10.56L18.46,9.43L20.79,10.05L21.31,8.12L19.54,7.65L20,5.88L18.07,5.36L17.45,7.69L15.45,8.82L13,7.38V5.12L14.71,3.41L13.29,2L12,3.29L10.71,2L9.29,3.41L11,5.12V7.38L8.5,8.82L6.5,7.69L5.92,5.36L4,5.88L4.47,7.65L2.7,8.12L3.22,10.05L5.55,9.43L7.55,10.56V13.45L5.55,14.58L3.22,13.96L2.7,15.89L4.47,16.36L4,18.12L5.93,18.64L6.55,16.31L8.55,15.18L11,16.62V18.88L9.29,20.59L10.71,22L12,20.71L13.29,22L14.7,20.59L13,18.88V16.62L15.5,15.17L17.5,16.3L18.12,18.63L20,18.12L19.53,16.35L21.3,15.88L20.79,13.95M9.5,10.56L12,9.11L14.5,10.56V13.44L12,14.89L9.5,13.44V10.56Z", It = "M12,15.39L8.24,17.66L9.23,13.38L5.91,10.5L10.29,10.13L12,6.09L13.71,10.13L18.09,10.5L14.77,13.38L15.76,17.66M22,9.24L14.81,8.63L12,2L9.19,8.63L2,9.24L7.45,13.97L5.82,21L12,17.27L18.18,21L16.54,13.97L22,9.24Z", Lt = "M21,9L17,5V8H10V10H17V13M7,11L3,15L7,19V16H14V14H7V11Z", Rt = "M11,21V16.74C10.53,16.91 10.03,17 9.5,17C7,17 5,15 5,12.5C5,11.23 5.5,10.09 6.36,9.27C6.13,8.73 6,8.13 6,7.5C6,5 8,3 10.5,3C12.06,3 13.44,3.8 14.25,5C14.33,5 14.41,5 14.5,5A5.5,5.5 0 0,1 20,10.5A5.5,5.5 0 0,1 14.5,16C14,16 13.5,15.93 13,15.79V21H11Z", zt = "M19,5V7H15V5H19M9,5V11H5V5H9M19,13V19H15V13H19M9,17V19H5V17H9M21,3H13V9H21V3M11,3H3V13H11V3M21,11H13V21H21V11M11,15H3V21H11V15Z", Bt = "M14.12,10H19V8.2H15.38L13.38,4.87C13.08,4.37 12.54,4.03 11.92,4.03C11.74,4.03 11.58,4.06 11.42,4.11L6,5.8V11H7.8V7.33L9.91,6.67L6,22H7.8L10.67,13.89L13,17V22H14.8V15.59L12.31,11.05L13.04,8.18M14,3.8C15,3.8 15.8,3 15.8,2C15.8,1 15,0.2 14,0.2C13,0.2 12.2,1 12.2,2C12.2,3 13,3.8 14,3.8Z", Vt = "M17.75,4.09L15.22,6.03L16.13,9.09L13.5,7.28L10.87,9.09L11.78,6.03L9.25,4.09L12.44,4L13.5,1L14.56,4L17.75,4.09M21.25,11L19.61,12.25L20.2,14.23L18.5,13.06L16.8,14.23L17.39,12.25L15.75,11L17.81,10.95L18.5,9L19.19,10.95L21.25,11M18.97,15.95C19.8,15.87 20.69,17.05 20.16,17.8C19.84,18.25 19.5,18.67 19.08,19.07C15.17,23 8.84,23 4.94,19.07C1.03,15.17 1.03,8.83 4.94,4.93C5.34,4.53 5.76,4.17 6.21,3.85C6.96,3.32 8.14,4.21 8.06,5.04C7.79,7.9 8.75,10.87 10.95,13.06C13.14,15.26 16.1,16.22 18.97,15.95M17.33,17.97C14.5,17.81 11.7,16.64 9.53,14.5C7.36,12.31 6.2,9.5 6.04,6.68C3.23,9.82 3.34,14.64 6.35,17.66C9.37,20.67 14.19,20.78 17.33,17.97Z", Ht = "M12,7A5,5 0 0,1 17,12A5,5 0 0,1 12,17A5,5 0 0,1 7,12A5,5 0 0,1 12,7M12,9A3,3 0 0,0 9,12A3,3 0 0,0 12,15A3,3 0 0,0 15,12A3,3 0 0,0 12,9M12,2L14.39,5.42C13.65,5.15 12.84,5 12,5C11.16,5 10.35,5.15 9.61,5.42L12,2M3.34,7L7.5,6.65C6.9,7.16 6.36,7.78 5.94,8.5C5.5,9.24 5.25,10 5.11,10.79L3.34,7M3.36,17L5.12,13.23C5.26,14 5.53,14.78 5.95,15.5C6.37,16.24 6.91,16.86 7.5,17.37L3.36,17M20.65,7L18.88,10.79C18.74,10 18.47,9.23 18.05,8.5C17.63,7.78 17.1,7.15 16.5,6.64L20.65,7M20.64,17L16.5,17.36C17.09,16.85 17.62,16.22 18.04,15.5C18.46,14.77 18.73,14 18.87,13.21L20.64,17M12,22L9.59,18.56C10.33,18.83 11.14,19 12,19C12.82,19 13.63,18.83 14.37,18.56L12,22Z", Ut = {
	alert: Ye,
	archive: Xe,
	down: Ze,
	up: Qe,
	calendar: $e,
	check: et,
	chevronDown: tt,
	back: nt,
	chevronRight: rt,
	clock: it,
	cancel: ot,
	close: at,
	cog: st,
	copy: ct,
	delete: lt,
	filter: pt,
	more: dt,
	group: ht,
	list: gt,
	hand: yt,
	help: bt,
	history: xt,
	info: Ct,
	bulb: Tt,
	search: Et,
	menu: Dt,
	pause: kt,
	play: jt,
	plus: Mt,
	plug: Nt,
	star: It,
	overview: zt,
	night: Vt,
	sunrise: Ht,
	sun: "M3.55 19.09L4.96 20.5L6.76 18.71L5.34 17.29M12 6C8.69 6 6 8.69 6 12S8.69 18 12 18 18 15.31 18 12C18 8.68 15.31 6 12 6M20 13H23V11H20M17.24 18.71L19.04 20.5L20.45 19.09L18.66 17.29M20.45 5L19.04 3.6L17.24 5.39L18.66 6.81M13 1H11V4H13M6.76 5.39L4.96 3.6L3.55 5L5.34 6.81L6.76 5.39M1 13H4V11H1M13 20H11V23H13",
	walk: Bt,
	restore: Pt,
	swap: Lt,
	other: ut
}, Wt = {
	weihnachten: Rt,
	winter: Ft,
	fasching: Ot,
	ostern: ft,
	fruehling: mt,
	sommer: Ht,
	herbst: wt,
	halloween: _t,
	feier: vt,
	ganzjaehrig: St,
	sonstiges: Tt
}, Gt = Object.keys(Wt);
// src/components/icon.ts
function k(e, t = !1) {
	let n = e in Ut ? Ut[e] : e;
	return Ae`<svg class="icon ${t ? "sm" : ""}" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d=${n}></path></svg>`;
}
// src/styles.ts
var A = c`
  :host {
    /* Farbrollen: Gold = Licht, Akzent = Bedienung, Orange/Rot = Achtung, alles andere neutral.
       Hier stehen die reinen Theme-Farben (ältere Browser), darunter in @supports die fein abgestimmten Mischungen. */
    --ds-bg: var(--primary-background-color, #eef2f8);
    --ds-card: var(--card-background-color, #fff);
    --ds-card-solid: linear-gradient(var(--ds-card), var(--ds-card)) var(--ds-bg); /* deckend, falls die Karte durchscheint: für alles, was über Inhalt liegt */
    --ds-text: var(--primary-text-color, #1b2442);
    --ds-text2: var(--secondary-text-color, #5a6480);
    --ds-line: var(--divider-color, #d9deea);
    --ds-outline: var(--ds-text2); /* Rand von Feldern und Schaltern */
    --ds-surface: var(--secondary-background-color, var(--ds-card)); /* ruhige Fläche in und neben Karten */
    --ds-accent: var(--primary-color, #3f51b5);
    --ds-on-accent: var(--text-primary-color, #fff);
    --ds-on-text: var(--ds-bg); /* Schrift auf einer Fläche in Textfarbe; die Kartenfarbe kann durchscheinen (Glas-Themes) */
    --ds-accent-soft: var(--ds-surface);
    --ds-accent-tag: var(--ds-surface); /* Namensschild */
    --ds-light: var(--state-light-active-color, #ffc107); /* wie leuchtende Lampen in HA */
    --ds-light-line: var(--ds-text2);
    --ds-light-soft: var(--ds-surface);
    --ds-light-ring: var(--ds-text2); /* um den hellen Schalterknopf */
    --ds-warn: var(--warning-color, #ffa600);
    --ds-warn-soft: var(--ds-surface);
    --ds-error: var(--error-color, #db4437);
    --ds-error-soft: var(--ds-surface);
    --ds-ok: var(--success-color, #43a047);
    --ds-radius: var(--ha-border-radius-lg, 14px);
    --ds-radius-in: var(--ha-border-radius-md, 8px); /* alles, was in einer Karte liegt */
    accent-color: var(--ds-accent);
    --ds-gap: var(--ha-space-3, 12px);
    color: var(--ds-text);
    font-family: var(--ha-font-family-body, var(--paper-font-body1_-_font-family, Roboto, "Noto Sans", sans-serif));
    font-size: 1rem;
    line-height: 1.4;
    box-sizing: border-box;
    text-wrap: pretty;
  }
  /* Farbige Schrift ist mit der Textfarbe gemischt: auf Hell wird sie dunkler, auf Dunkel heller und bleibt so lesbar. */
  @supports (color: color-mix(in srgb, red, blue)) {
    :host {
      --ds-text2: color-mix(in srgb, var(--secondary-text-color, #5a6480) 88%, var(--ds-text)); /* auch auf getönten Flächen lesbar */
      --ds-outline: color-mix(in srgb, var(--ds-text) 52%, var(--ds-card)); /* 3:1 */
      --ds-surface: color-mix(in srgb, var(--ds-text) 7%, var(--ds-card));
      --ds-accent: color-mix(in srgb, var(--primary-color, #3f51b5) 60%, var(--ds-text));
      --ds-on-accent: var(--ds-on-text);
      --ds-accent-soft: color-mix(in srgb, var(--primary-color, #3f51b5) 16%, var(--ds-card));
      --ds-accent-tag: color-mix(in srgb, var(--primary-color, #3f51b5) 30%, var(--ds-card));
      --ds-light-line: color-mix(in srgb, var(--ds-light) 58%, var(--ds-text));
      --ds-light-soft: color-mix(in srgb, var(--ds-light) 28%, var(--ds-card));
      --ds-light-ring: color-mix(in srgb, var(--ds-light) 45%, black);
      /* Rot im Orange hält „Achtung“ vom Gold der Lichter fern */
      --ds-warn-base: color-mix(in srgb, var(--warning-color, #ffa600), var(--error-color, #db4437));
      --ds-warn: color-mix(in srgb, var(--ds-warn-base) 60%, var(--ds-text));
      --ds-warn-soft: color-mix(in srgb, var(--ds-warn-base) 16%, var(--ds-card));
      --ds-error: color-mix(in srgb, var(--error-color, #db4437) 65%, var(--ds-text));
      --ds-error-soft: color-mix(in srgb, var(--error-color, #db4437) 16%, var(--ds-card));
      --ds-ok: color-mix(in srgb, var(--success-color, #43a047) 80%, var(--ds-text));
    }
  }
  @supports (color: oklch(from red clamp(0.2, (0.6 - l) * 99, 1) 0 h)) {
    :host {
      /* Fast Schwarz oder Weiß, je nach Theme. */
      --ds-on-text: oklch(from var(--ds-text) clamp(0.2, (0.6 - l) * 99, 1) 0 h);
      --ds-card-solid: linear-gradient(var(--ds-card), var(--ds-card)) oklch(from var(--ds-bg) l c h / 1);
      /* Etwas wärmer: Dunkles Gold wirkt sonst oliv */
      --ds-light-soft: color-mix(in srgb, oklch(from var(--ds-light) l c calc(h - 14)) 28%, var(--ds-card));
    }
  }
  /* Ausdrücklich border-box statt inherit: Inhalte von <details> erben sonst über dessen UA-Schatten content-box. */
  *,
  *::before,
  *::after {
    box-sizing: border-box;
  }
  h1,
  h2,
  h3,
  p {
    margin: 0;
  }
  h1 {
    font-size: 1.75rem;
    line-height: 1.15;
    font-weight: 700;
  }
  /* Schmales Handy: Platz für den Knopf neben der Überschrift */
  @container (max-width: 380px) {
    h1 {
      font-size: 1.5rem;
    }
  }
  h2 {
    font-size: 1.15rem;
    line-height: 1.25;
    font-weight: 700;
  }
  h3 {
    font-size: 1rem;
    font-weight: 700;
  }
  .muted {
    color: var(--ds-text2);
  }
  .small {
    font-size: 0.8125rem;
  }
  .tnum {
    font-variant-numeric: tabular-nums;
  }
  /* Zahl+Einheit, Uhrzeiten: nie getrennt umbrechen */
  .nb {
    white-space: nowrap;
  }
  /* Ohne Silbentrennung; nur Wörter, die allein nicht in die Zeile passen, dürfen brechen (break-word ändert die Mindestbreite nicht). */
  p,
  .wrap {
    hyphens: manual;
    overflow-wrap: break-word;
    text-wrap: pretty;
  }
  :lang(zh) {
    line-break: strict;
  }
  svg.icon {
    width: 1.5rem;
    height: 1.5rem;
    flex: none;
    fill: currentColor;
  }
  svg.icon.sm {
    width: 1.125rem;
    height: 1.125rem;
  }
  button,
  input,
  select,
  textarea {
    font: inherit;
    color: inherit;
  }
  button {
    -webkit-tap-highlight-color: transparent;
    touch-action: manipulation;
    cursor: pointer;
  }
  .btn {
    min-height: 48px;
    min-width: 48px;
    padding: 0 16px;
    border-radius: 24px;
    border: 1px solid var(--ds-line);
    background: var(--ds-card);
    color: var(--ds-text);
    font-weight: 600;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    text-align: center;
    line-height: 1.2;
    max-width: 100%;
  }
  .btn.primary {
    background: var(--ds-accent);
    border-color: var(--ds-accent);
    color: var(--ds-on-accent);
  }
  .btn.danger {
    color: var(--ds-error);
    border-color: color-mix(in srgb, var(--ds-error) 45%, var(--ds-line));
  }
  .btn.ghost {
    border-color: transparent;
    background: transparent;
    color: var(--ds-accent);
  }
  .btn[disabled] {
    opacity: 0.5;
    cursor: default;
  }
  .btn.chip {
    min-height: 48px;
    padding: 0 14px;
    font-weight: 600;
  }
  .btn.chip[aria-pressed="true"] {
    background: var(--ds-accent);
    color: var(--ds-on-accent);
    border-color: var(--ds-accent);
  }
  .icon-btn {
    width: 48px;
    height: 48px;
    border: 0;
    background: transparent;
    border-radius: 50%;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    color: var(--ds-text2);
    flex: none;
  }
  .card {
    background: var(--ds-card);
    border: 1px solid var(--ds-line);
    border-radius: var(--ds-radius);
  }
  .row {
    display: flex;
    align-items: center;
    gap: var(--ds-gap);
  }
  .grow {
    flex: 1 1 auto;
    min-width: 0;
  }
  .stack {
    display: flex;
    flex-direction: column;
    gap: var(--ds-gap);
  }
  .tone-on {
    color: var(--ds-text);
  }
  .tone-off {
    color: var(--ds-text2);
  }
  .tone-warn {
    color: var(--ds-warn);
  }
  /* Bleibt beim Umbruch beisammen, bricht nur in sich, wenn die Zeile nicht reicht */
  .unreachable {
    display: inline-block;
    color: var(--ds-warn);
  }
  .tone-error {
    color: var(--ds-error);
  }
  .tone-muted {
    color: var(--ds-text2);
  }
  .pill {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: 28px;
    padding: 2px 12px;
    border-radius: 14px;
    background: var(--ds-surface);
    color: var(--ds-text);
    font-size: 0.8125rem;
    font-weight: 600;
  }
  .pill.warn {
    background: var(--ds-warn-soft);
    color: var(--ds-warn);
  }
  .pill.error {
    background: var(--ds-error-soft);
    color: var(--ds-error);
  }
  .banner {
    display: flex;
    align-items: center;
    gap: var(--ds-gap);
    padding: 10px 12px;
    border-radius: var(--ds-radius-in);
    background: var(--ds-warn-soft);
    color: var(--ds-text);
    font-weight: 500;
  }
  /* Der Text bleibt gut lesbar, die Farbe tragen Fläche und Symbol */
  .banner > svg {
    color: var(--ds-text2);
  }
  .banner > svg:first-child {
    color: var(--ds-warn);
  }
  .banner.error {
    background: var(--ds-error-soft);
  }
  /* Ohne Symbol trägt ein Streifen die Farbe */
  .banner:not(.info):not(:has(> svg:first-child)) {
    border-inline-start: 4px solid var(--ds-warn);
  }
  .banner.error:not(:has(> svg:first-child)) {
    border-inline-start-color: var(--ds-error);
  }
  .banner.error > svg:first-child {
    color: var(--ds-error);
  }
  .banner.info {
    background: var(--ds-surface);
  }
  .banner.info > svg:first-child {
    color: var(--ds-text2);
  }
  label.field {
    display: flex;
    flex-direction: column;
    gap: 4px;
    font-size: 0.8125rem;
    color: var(--ds-text2);
    font-weight: 600;
  }
  input[type="text"],
  input[type="search"],
  input[type="number"],
  input[type="time"],
  input[type="date"],
  select,
  textarea {
    min-height: 48px;
    padding: 0 12px;
    font-size: 1rem; /* ≥ 16 px: iOS zoomt sonst beim Fokussieren */
    border-radius: var(--ds-radius-in);
    border: 1px solid var(--ds-outline);
    background: var(--ds-card);
    color: var(--ds-text);
    max-width: 100%;
    width: 100%;
    font-weight: 400;
  }
  .group-accent {
    background: var(--ds-accent-tag);
    color: var(--ds-text);
    padding: 5px 10px;
    border-radius: var(--ds-radius-in);
    line-height: 1.3;
    width: fit-content;
    max-width: 100%;
    overflow-wrap: anywhere;
    text-wrap: balance;
    font-weight: 650;
  }
  input:focus-visible,
  select:focus-visible,
  button:focus-visible,
  summary:focus-visible,
  [tabindex]:focus-visible {
    outline: 2px solid var(--ds-accent);
    outline-offset: 2px;
  }
  /* Kopfzeilen schließen bündig mit ihrer Karte ab, außen wäre der Rahmen abgeschnitten */
  summary:focus-visible {
    outline-offset: -2px;
  }
  .switch {
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 52px;
    height: 48px;
    flex: none;
  }
  .switch input {
    appearance: none;
    margin: 0;
    width: 52px;
    height: 32px;
    border-radius: 24px;
    border: 2px solid var(--ds-outline);
    background: transparent;
    position: relative;
    cursor: pointer;
    transition: background 0.15s;
  }
  .switch input::after {
    content: "";
    position: absolute;
    top: 2px;
    left: 2px;
    width: 24px;
    height: 24px;
    border-radius: 50%;
    background: var(--ds-text2);
    transform: scale(0.75); /* aus = kleiner Knopf im Rahmen, an = großer auf voller Fläche: auch ohne Farbe zu erkennen */
    transition: transform 0.15s;
  }
  .switch input:checked {
    background: var(--ds-accent);
    border-color: var(--ds-accent);
  }
  .switch input:checked::after {
    background: var(--ds-on-accent);
    transform: translateX(20px);
  }
  /* Schaltet echtes Licht statt einer Einstellung */
  .lights .switch input:checked {
    background: var(--ds-light);
    border-color: var(--ds-light-line);
  }
  .lights .switch input:checked::after {
    background: var(--text-primary-color, #fff);
    box-shadow: 0 0 0 2px var(--ds-light-ring);
  }
  .switch input:disabled {
    opacity: 0.4;
    cursor: default;
  }
  @media (forced-colors: active) {
    .switch input::after {
      forced-color-adjust: none;
      background: ButtonText;
    }
    :is(.switch, .lights .switch) input:checked {
      forced-color-adjust: none;
      background: Highlight;
      border-color: Highlight;
    }
    :is(.switch, .lights .switch) input:checked::after {
      box-shadow: none;
      background: HighlightText;
    }
    .switch input:disabled {
      border-color: GrayText;
      opacity: 1;
    }
    .switch input:disabled::after {
      background: GrayText;
    }
    .btn.chip[aria-pressed="true"] {
      forced-color-adjust: none;
      background: Highlight;
      color: HighlightText;
    }
  }
  /* Seitenkopf: Überschrift links, rechts am Rand der Knopf für das zugehörige Blatt */
  .page-head {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .page-head h1 {
    flex: 1 1 auto;
    min-width: min-content; /* ein langes Wort darf nicht in den Knopf ragen */
  }
  .page-head .btn {
    flex: 0 1 auto;
    padding: 4px 20px;
    color: var(--ds-accent);
  }
  .page-head .btn .wrap {
    text-wrap: balance; /* „heute“ steht sonst in manchen Sprachen allein in der zweiten Zeile */
  }
  /* Sehr schmal: Der Platz gehört der Überschrift */
  @container (max-width: 340px) {
    .page-head .btn {
      padding-inline: 12px;
    }
  }
  .occ {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px 12px;
    padding-top: 8px;
  }
  .occ .small {
    display: block;
  }
  .occ .grow {
    flex-basis: 6.5rem;
    min-width: min-content;
  }
  .occ .ic {
    width: 40px;
    height: 40px;
    border-radius: var(--ds-radius-in);
    background: var(--ds-surface);
    color: var(--ds-text);
    display: grid;
    place-items: center;
    flex: none;
  }
  /* Was gerade gilt, liest man zuerst; die nächste Schaltung tritt zurück */
  .status {
    font-size: 0.8125rem; /* betont durch Stärke und Farbe: größer bräuchte sie in vielen Sprachen eine Zeile mehr */
    font-weight: 500;
  }
  .group-switch {
    display: flex;
    flex-direction: column;
    align-items: center;
    flex: none;
    max-width: 5.5rem; /* lange Beschriftungen umbrechen, statt den Gruppennamen zu quetschen */
    gap: 6px;
    font-size: 0.75rem;
    line-height: 1.25;
    color: var(--ds-text2);
    text-align: center;
  }
  .group-switch b {
    color: var(--ds-text);
    white-space: nowrap;
  }
  /* Tippziel ist die ganze Beschriftung, der Schalter selbst braucht keinen Rand */
  .group-switch .switch {
    width: 60px;
    height: 36px;
  }
  .group-switch .switch input {
    width: 60px;
    height: 36px;
  }
  .group-switch .switch input::after {
    width: 28px;
    height: 28px;
  }
  .group-switch .switch input:checked::after {
    transform: translateX(24px);
  }
  /* Zeile mit Haken oder Auswahlpunkt; nur das direkte Kind, damit Schalter in der Zeile ihre Form behalten */
  .cb {
    display: flex;
    gap: 12px;
    align-items: center;
    min-height: 48px;
  }
  .cb > input {
    width: 24px;
    height: 24px;
    margin: 0;
    flex: none;
  }
  /* Erklärung unter der Beschriftung: eigene Zeilenhöhe statt der größeren des umgebenden Textes */
  :is(.cb, .set) > span > br + .small {
    display: inline-block;
  }
  .seg {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .sr {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
`, j = class extends C {
	constructor(...e) {
		super(...e), this.value = 0, this.min = 0, this.max = 1440, this.step = 5, this.unit = "", this.decLabel = "−", this.incLabel = "+";
	}
	static {
		this.styles = [A, c`
      :host {
        display: inline-flex;
      }
      .st {
        display: inline-flex;
        align-items: center;
        border: 1px solid var(--ds-outline);
        border-radius: 24px;
        background: var(--ds-card);
      }
      .st button {
        width: 48px;
        height: 48px;
        border: 0;
        background: transparent;
        font-size: 1.25rem;
        border-radius: 50%;
      }
      .v {
        min-width: 4.5rem;
        text-align: center;
        font-weight: 600;
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
      }
    `];
	}
	set(e) {
		let t = Math.max(this.min, Math.min(this.max, e));
		t !== this.value && this.dispatchEvent(new CustomEvent("value-changed", {
			detail: t,
			bubbles: !0,
			composed: !0
		}));
	}
	render() {
		return v`<div class="st" role="group">
      <button type="button" aria-label=${this.decLabel} @click=${() => this.set(this.value - this.step)}>−</button>
      <span class="v">${this.display ? this.display(this.value) : `${this.value}\u00a0${this.unit}`}</span>
      <button type="button" aria-label=${this.incLabel} @click=${() => this.set(this.value + this.step)}>+</button>
    </div>`;
	}
};
D([T({ type: Number })], j.prototype, "value", void 0), D([T({ type: Number })], j.prototype, "min", void 0), D([T({ type: Number })], j.prototype, "max", void 0), D([T({ type: Number })], j.prototype, "step", void 0), D([T()], j.prototype, "unit", void 0), D([T({ attribute: !1 })], j.prototype, "display", void 0), D([T()], j.prototype, "decLabel", void 0), D([T()], j.prototype, "incLabel", void 0), j = D([w("ds-stepper")], j);
var Kt = class extends C {
	constructor(...e) {
		super(...e), this.advanced = !1, this.label = "";
	}
	static {
		this.styles = [A, c`
      :host {
        display: block;
      }
      .grid {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        align-items: center;
      }
      select {
        width: auto;
        min-width: 9rem;
      }
      input[type="time"] {
        width: auto;
      }
    `];
	}
	emit(e) {
		this.dispatchEvent(new CustomEvent("edge-changed", {
			detail: e,
			bubbles: !0,
			composed: !0
		}));
	}
	kind() {
		return this.edge.type === "sun" ? this.edge.event ?? "sunset" : "time";
	}
	setKind(e) {
		let t = {
			not_before: this.edge.not_before ?? null,
			not_after: this.edge.not_after ?? null
		};
		e === "time" ? this.emit({
			type: "time",
			time: this.edge.time ?? "18:00",
			...t
		}) : this.emit({
			type: "sun",
			event: e,
			offset_min: this.edge.offset_min ?? 0,
			...t
		});
	}
	render() {
		let e = this.t, t = this.edge;
		return v`<div class="grid" role="group" aria-label=${this.label}>
        <select aria-label=${this.label} .value=${this.kind()} @change=${(e) => this.setKind(e.target.value)}>
          <option value="time" ?selected=${this.kind() === "time"}>${e("edge.time")}</option>
          <option value="sunrise" ?selected=${this.kind() === "sunrise"}>${e("edge.sunrise")}</option>
          <option value="sunset" ?selected=${this.kind() === "sunset"}>${e("edge.sunset")}</option>
        </select>
        ${t.type === "time" ? v`<input type="time" aria-label=${e("edge.clock")} .value=${(t.time ?? "00:00").slice(0, 5)} @change=${(e) => this.emit({
			...t,
			time: e.target.value
		})} />` : v`<ds-stepper
              .value=${t.offset_min ?? 0}
              .min=${-240}
              .max=${240}
              .step=${5}
              unit="min"
              decLabel=${e("common.minus5")}
              incLabel=${e("common.plus5")}
              @value-changed=${(e) => this.emit({
			...t,
			offset_min: e.detail
		})}
            ></ds-stepper>`}
      </div>
      ${this.advanced && t.type === "sun" ? v`<div class="grid" style="margin-top:8px">
            <label class="field">${e("edge.not_before")}<input type="time" .value=${t.not_before?.slice(0, 5) ?? ""} @change=${(e) => this.emit({
			...t,
			not_before: e.target.value || null
		})} /></label>
            <label class="field">${e("edge.not_after")}<input type="time" .value=${t.not_after?.slice(0, 5) ?? ""} @change=${(e) => this.emit({
			...t,
			not_after: e.target.value || null
		})} /></label>
          </div>` : b}`;
	}
};
D([T({ attribute: !1 })], Kt.prototype, "edge", void 0), D([T({ attribute: !1 })], Kt.prototype, "t", void 0), D([T({ type: Boolean })], Kt.prototype, "advanced", void 0), D([T()], Kt.prototype, "label", void 0), Kt = D([w("ds-edge")], Kt);
// src/components/ds-sheet.ts
var qt = 0, M = class extends C {
	constructor(...e) {
		super(...e), this.open = !1, this.heading = "", this.closeLabel = "Close", this.full = !1, this.wide = !1, this.hasFooter = !1, this.marker = 0, this.closing = !1, this.onPop = () => {
			this.open && history.state?.dsSheet !== this.marker && !this.stillOnStack() && this.finish();
		};
	}
	static {
		this.styles = [A, c`
      dialog {
        padding: 0;
        border: 0;
        background: var(--ds-card-solid);
        color: var(--ds-text);
        max-width: 100vw;
        width: min(560px, 100vw);
        max-height: min(92vh, 100dvh);
        border-radius: var(--ds-radius) var(--ds-radius) 0 0;
        margin: auto auto 0;
        overflow: hidden;
        box-shadow: 0 -8px 30px rgb(0 0 0 / 0.25);
      }
      dialog.full {
        height: min(92vh, 100dvh);
      }
      dialog::backdrop {
        background: rgb(8 12 30 / 0.45);
      }
      @media (min-width: 700px) {
        dialog {
          margin: auto;
          border-radius: var(--ds-radius);
        }
        dialog.wide {
          width: min(760px, 100vw);
        }
      }
      .box {
        display: flex;
        flex-direction: column;
        max-height: inherit;
        height: 100%;
      }
      header {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 8px 8px 8px 20px;
        border-bottom: 1px solid var(--ds-line);
      }
      header h2 {
        flex: 1 1 auto;
        min-width: 0;
      }
      .body {
        overflow: auto;
        padding: 16px 20px;
        flex: 1 1 auto;
        padding-bottom: calc(16px + var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px)));
      }
      footer {
        padding: 12px 20px calc(12px + var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px)));
        border-top: 1px solid var(--ds-line);
      }
      /* Alle Knöpfe stecken in einer Hülle, deshalb hier statt am <footer> */
      ::slotted([slot="footer"]) {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: flex-end;
        gap: 12px;
      }
    `];
	}
	stillOnStack() {
		let e = history.state?.dsSheet;
		return e !== void 0 && e > this.marker;
	}
	connectedCallback() {
		super.connectedCallback(), window.addEventListener("popstate", this.onPop);
	}
	disconnectedCallback() {
		window.removeEventListener("popstate", this.onPop), super.disconnectedCallback();
	}
	updated(e) {
		e.has("open") && (this.open && !this.dialog.open ? (this.marker = ++qt, this.closing = !1, history.pushState({
			...history.state,
			dsSheet: this.marker
		}, ""), this.dialog.showModal()) : !this.open && this.dialog.open && this.dialog.close());
	}
	close() {
		if (!this.open || this.closing) return;
		this.closing = !0, history.state?.dsSheet === this.marker ? history.back() : this.finish();
		let { marker: e } = this;
		setTimeout(() => {
			this.open && this.marker === e && this.finish();
		}, 300);
	}
	finish() {
		this.closing = !1, this.open = !1, this.dispatchEvent(new CustomEvent("sheet-closed", {
			bubbles: !0,
			composed: !0
		}));
	}
	render() {
		return v`<dialog
      class="${this.full ? "full" : ""} ${this.wide ? "wide" : ""}"
      aria-label=${this.heading}
      @cancel=${(e) => {
			e.preventDefault(), this.close();
		}}
      @click=${(e) => {
			e.target === this.dialog && this.close();
		}}
    >
      <div class="box">
        <header>
          <h2 class="wrap">${this.heading}</h2>
          <button class="icon-btn" aria-label=${this.closeLabel} @click=${() => this.close()}>${k("close")}</button>
        </header>
        <div class="body"><slot></slot></div>
        <footer part="footer" ?hidden=${!this.hasFooter}><slot name="footer" @slotchange=${(e) => this.hasFooter = e.target.assignedElements().length > 0}></slot></footer>
      </div>
    </dialog>`;
	}
};
D([T({
	type: Boolean,
	reflect: !0
})], M.prototype, "open", void 0), D([T()], M.prototype, "heading", void 0), D([T()], M.prototype, "closeLabel", void 0), D([T({ type: Boolean })], M.prototype, "full", void 0), D([T({ type: Boolean })], M.prototype, "wide", void 0), D([E()], M.prototype, "hasFooter", void 0), D([Je("dialog")], M.prototype, "dialog", void 0), M = D([w("ds-sheet")], M);
// src/codes.ts
function Jt(e, t, n) {
	let r = `${t}.${n}`, i = e(r);
	return i === r ? null : i;
}
function Yt(e, t) {
	let n = Jt(e, "check", t);
	if (n !== null) return n;
	let r = t.indexOf(":");
	if (r > 0) {
		let n = t.slice(0, r), i = t.slice(r + 1), a = Jt(e, "check", n === "start" || n === "end" ? i : n);
		if (a !== null) return a;
	}
	return e("check.other");
}
function Xt(e, t) {
	return Jt(e, "winskip", t) ?? e("winskip.other");
}
// src/format.ts
var Zt = /* @__PURE__ */ new Map();
function Qt(e, t) {
	let n = JSON.stringify([
		e.lang,
		e.tz,
		t
	]), r = Zt.get(n);
	return r || (r = new Intl.DateTimeFormat(e.lang === "pseudo" ? "en" : e.lang, {
		timeZone: e.tz,
		...t
	}), Zt.set(n, r)), r;
}
function N(e, t) {
	let n = typeof e == "string" ? new Date(e) : e;
	return Qt(t, {
		hour: "2-digit",
		minute: "2-digit",
		hour12: t.hour12 ?? !1
	}).format(n);
}
function $t(e) {
	return e.replace(/ /g, "\xA0").replace(/-/g, "‑").replace(/\//g, "/⁠");
}
function P(e, t) {
	let n = typeof e == "string" ? new Date(e) : e;
	return $t(Qt(t, {
		weekday: "short",
		day: "2-digit",
		month: "2-digit"
	}).format(n));
}
function en(e, t) {
	let n = typeof e == "string" ? new Date(e) : e;
	return $t(Qt(t, {
		weekday: "short",
		day: "numeric",
		month: "numeric"
	}).format(n));
}
function F(e, t) {
	let n = typeof e == "string" ? new Date(e) : e, r = Qt({
		...t,
		lang: "en-CA"
	}, {
		year: "numeric",
		month: "2-digit",
		day: "2-digit"
	}).formatToParts(n), i = (e) => r.find((t) => t.type === e)?.value ?? "";
	return `${i("year")}-${i("month")}-${i("day")}`;
}
function tn(e, t) {
	let [n, r, i] = e.split("-").map(Number);
	return new Date(Date.UTC(n, r - 1, i + t)).toISOString().slice(0, 10);
}
function I(e, t) {
	let n = Qt({
		...t,
		lang: "en-GB"
	}, {
		hour: "2-digit",
		minute: "2-digit",
		hourCycle: "h23"
	}).formatToParts(typeof e == "string" ? new Date(e) : e), r = (e) => Number(n.find((t) => t.type === e)?.value ?? 0);
	return r("hour") * 60 + r("minute");
}
function nn(e, t, n) {
	let r = F(e, n);
	return {
		time: N(e, n),
		date: r === t ? null : P(e, n)
	};
}
function rn(e) {
	return `${e < 0 ? "−" : "+"}${Math.abs(e)}\u00a0min`;
}
// src/overview.ts
function an(e) {
	return {
		date: tn(e, -2),
		days: 4
	};
}
function on(e, t, n) {
	let r = (e) => {
		let r = F(e, n);
		return r < t ? 0 : r > t ? 1440 : I(e, n);
	}, i = e.flatMap(({ windows: e }) => e.flatMap((e) => !e.skipped && e.start && e.end ? [{
		from: r(e.start),
		to: r(e.end)
	}] : [])).filter(({ from: e, to: t }) => t > e).sort((e, t) => e.from - t.from), a = [];
	for (let e of i) {
		let t = a.at(-1);
		t && t.to >= e.from ? t.to = Math.max(t.to, e.to) : a.push(e);
	}
	return a;
}
function L(e) {
	return e.exists && e.state !== "on" && e.state !== "off";
}
function R(e) {
	return e.state === "on" && e.exists !== !1;
}
function sn(e) {
	return e.config.presence.mode !== "none" || e.config.subgroups.some((e) => e.rules_enabled !== !1 && e.presence === "own" && e.presence_config != null && e.presence_config.mode !== "none");
}
function cn(e) {
	return e === "away" || e === "early_off_present";
}
function ln(e, t, n, r) {
	let i = [];
	for (let a of e) {
		if (a.group_id !== t || a.kind !== "command" && a.kind !== "skipped") continue;
		let [e, o] = a.detail.split(":"), s;
		if (a.kind === "skipped" && cn(e ?? "")) s = "skipped";
		else if (a.kind === "command" && (e === "on" || e === "off") && (o === "presence" || o === "early_off_time")) s = e;
		else continue;
		F(a.time, r) === n && i.push({
			memberId: a.member_id,
			time: a.time,
			kind: s
		});
	}
	return i.sort((e, t) => Date.parse(t.time) - Date.parse(e.time));
}
// src/derive.ts
function un(e, t, n, r) {
	let i = e.filter((e) => e.entity_id === t).sort((e, t) => e.time.localeCompare(t.time) || (e.time < t.time ? -1 : 0)), a = [], o = null;
	for (let e of i) {
		let t = F(e.time, r) === n ? I(e.time, r) : F(e.time, r) > n ? 1440 : 0;
		e.state === "on" ? o === null && (o = t) : (a.push({
			from: o ?? 0,
			to: t
		}), o = null);
	}
	return o !== null && o < 1440 && a.push({
		from: o,
		to: 1440
	}), a.filter((e) => e.to > e.from);
}
function dn(e, t, n, r, i, a) {
	let o = e.filter((e) => e.member_id === t && (e.kind === "command" || e.kind === "manual_detected")).map((e) => ({
		at: e.time,
		on: fn(e)
	})).filter((e) => e.on !== null && F(e.at, r) === n).sort((e, t) => e.at.localeCompare(t.at)), s = [], c = null;
	o[0] && !o[0].on && (c = 0);
	for (let e of o) {
		let t = I(e.at, r);
		e.on ? c === null && (c = t) : c !== null && (s.push({
			from: c,
			to: t
		}), c = null);
	}
	return c === null ? i !== null && F(i, r) === n && a && o.length === 0 && s.push({
		from: 0,
		to: I(i, r)
	}) : i === null || F(i, r) !== n ? s.push({
		from: c,
		to: 1440
	}) : a && s.push({
		from: c,
		to: I(i, r)
	}), s.filter((e) => e.to > e.from);
}
function fn(e) {
	let t = e.detail.split(":");
	if (e.kind === "command") return t[0] === "on" || t[0] !== "off" && null;
	let n = t[0] === "user" ? t[2] : t[1];
	return n === "on" || n !== "off" && null;
}
function z(e) {
	return e.decor_name || e.name || e.entity_id;
}
function pn(e) {
	let t = [];
	for (let n of e.group_order) {
		let r = e.groups[n];
		if (r) for (let e of r.members) {
			let n = {
				groupId: r.id,
				groupName: r.name,
				memberName: z(e),
				entityId: e.entity_id
			};
			e.exists ? e.execution === "failed" ? t.push({
				...n,
				id: `failed:${e.id}`,
				kind: "failed",
				severity: "warn"
			}) : L(e) && e.decision.target === !0 && t.push({
				...n,
				id: `offline:${e.id}`,
				kind: "offline",
				severity: "warn"
			}) : t.push({
				...n,
				id: `missing:${e.id}`,
				kind: "missing",
				severity: "error"
			}), e.override && !e.override.source.startsWith("user:") && e.override.source !== "user" && e.decision.code === "manual" && t.push({
				...n,
				id: `manual:${e.id}`,
				kind: e.override.source === "automation" ? "manual_automation" : "manual",
				severity: "info"
			});
		}
	}
	for (let n of e.conflicts) t.push({
		id: `conflict:${n.member_id}`,
		kind: "conflict",
		severity: "error",
		entityId: n.entity_id,
		groupId: n.group_id
	});
	for (let n of e.problems) n.kind === "source" && t.push({
		id: `source:${n.entity_id}`,
		kind: "source",
		severity: "warn",
		entityId: n.entity_id
	});
	let n = {
		error: 0,
		warn: 1,
		info: 2
	};
	return t.sort((e, t) => n[e.severity] - n[t.severity]);
}
function mn(e) {
	let t = e.decision.target, n = e.state === "on";
	return !e.exists || e.execution === "failed" || L(e) || e.override || e.temporary || e.decision.code === "away" || e.decision.code === "early_off_present" ? !0 : t !== null && t !== n;
}
function hn(e) {
	let t = [], n = /* @__PURE__ */ new Map();
	for (let r of e.group_order) {
		let i = e.groups[r];
		i && (n.has(i.occasion) || (n.set(i.occasion, []), t.push(i.occasion)), n.get(i.occasion)?.push(i));
	}
	return t.map((e) => ({
		occasion: e,
		groups: n.get(e) ?? []
	}));
}
function gn(e) {
	let t = new Set(e.config.subgroups.map((e) => e.id));
	return [{
		id: null,
		name: e.name,
		members: e.members.filter((e) => e.subgroup_id === null || !t.has(e.subgroup_id))
	}, ...e.config.subgroups.map((t) => ({
		id: t.id,
		name: t.name,
		members: e.members.filter((e) => e.subgroup_id === t.id)
	}))].filter((e) => e.members.length);
}
function _n(e, t) {
	return e.automation.hold !== null || t !== null && e.automation.subgroups[t] === !1;
}
var vn = (e) => `${e.state}:${Math.floor(Date.parse(e.until) / 6e4)}`;
function yn(e) {
	let t = new Set(e.members.filter((e) => e.exists).map((e) => e.temporary && vn(e.temporary)));
	return t.size === 1 && !t.has(null);
}
function bn(e) {
	let t = /* @__PURE__ */ new Map(), n = e.members.filter((e) => e.exists);
	for (let { id: r, subgroup_id: i, temporary: a } of n) {
		if (!a) continue;
		let o = _n(e, i), s = `${vn(a)}:${o}`, c = t.get(s) ?? {
			state: a.state,
			until: a.until,
			memberIds: [],
			all: !1,
			part: null,
			held: o
		};
		c.memberIds.push(r), c.all = c.memberIds.length === n.length, t.set(s, c);
	}
	let r = gn(e).filter((e) => e.id !== null);
	for (let e of t.values()) e.part = e.all ? null : r.find((t) => {
		let n = t.members.filter((e) => e.exists).map((e) => e.id);
		return n.length === e.memberIds.length && n.every((t) => e.memberIds.includes(t));
	})?.id ?? null;
	return [...t.values()].sort((e, t) => Date.parse(e.until) - Date.parse(t.until));
}
function xn(e) {
	return {
		total: e.members.length,
		on: e.members.filter(R).length,
		unreachable: e.members.filter((e) => !e.exists || L(e)).length
	};
}
function Sn(e, t) {
	let n = e.members.flatMap((n) => {
		if (!n.exists || t !== null && n.subgroup_id !== t) return [];
		let { target: r, code: i } = n.decision;
		return r === null || _n(e, n.subgroup_id) ? L(n) ? [] : [{
			on: R(n),
			rank: 3
		}] : [{
			on: r,
			rank: i === "manual" ? 2 : +(i === "temporary")
		}];
	});
	for (let e = 3; e >= 0; e--) {
		let t = n.reduce((t, n) => n.rank > e ? t : t + (n.on ? 1 : -1), 0);
		if (t) return t > 0;
	}
	return n.length > 0;
}
function Cn(e, t) {
	if (!e.enabled) return !1;
	if (!e.paused_until) return !0;
	let n = Date.parse(e.paused_until), r = Date.parse(t);
	return !(Number.isFinite(n) && Number.isFinite(r) && n > r);
}
var wn = /* @__PURE__ */ new Set([
	"command",
	"offline",
	"waiting_stagger",
	"override_expired_offline",
	"temporary_dropped_offline",
	"override_ended",
	"override_dropped",
	"pause_ended",
	"temporary_ended",
	"skipped",
	"presence_changed",
	"unavailable",
	"back_online",
	"debounce",
	"external_ignored",
	"manual_detected",
	"failed",
	"not_reached",
	"config",
	"release",
	"member_conflict",
	"ha_start",
	"ha_stop",
	"history_gap"
]), Tn = /* @__PURE__ */ new Set([
	"plan",
	"reconcile",
	"back_online",
	"direct",
	"temporary",
	"retry",
	"release",
	"added",
	"pause_ended",
	"dawn",
	"temporary_ended",
	"temporary_restore",
	"early_off_time",
	"presence",
	"echo_correction",
	"clear_override",
	"automation_on",
	"season_end",
	"config_saved",
	"restored",
	"retry_dropped"
]), En = /* @__PURE__ */ new Set([
	"missing",
	"temporary",
	"not_controlled",
	"manual",
	"window_excluded",
	"early_end",
	"schedule",
	"not_today",
	"away",
	"early_off_present",
	"on_schedule",
	"send_obsolete",
	"retry_obsolete"
]), Dn = /* @__PURE__ */ new Set([
	"switch_point",
	"dawn",
	"max_48h",
	"early_off_time",
	"absence_began"
]), On = /* @__PURE__ */ new Set([
	"group_create",
	"group_update",
	"group_delete",
	"group_duplicate",
	"group_archive",
	"group_restore",
	"member_add",
	"member_move",
	"member_remove",
	"member_reorder",
	"member_replace",
	"member_set",
	"names_reset",
	"season_end",
	"season_start",
	"settings",
	"config_apply",
	"restore",
	"entity_renamed"
]), kn = /* @__PURE__ */ new Set([
	"present",
	"absent",
	"unknown"
]), An = /* @__PURE__ */ new Set([
	"unavailable",
	"offline",
	"not_reached",
	"failed",
	"member_conflict",
	"history_gap"
]), jn = (e) => An.has(e) ? "dev" : e === "manual_detected" ? "hand" : "", Mn = (e, t) => e(Tn.has(t) ? `hist.reason.${t}` : "hist.reason.other"), Nn = (e) => e === "on" || e === "off" ? e : "other", Pn = (e) => e === "user" || e?.startsWith("user:") ? "user" : e === "automation" ? "automation" : "other";
function Fn(e, t) {
	let n = e.detail.split(":");
	if (!wn.has(e.kind)) return e.kind;
	switch (e.kind) {
		case "command": return t("hist.command", {
			state: n[0] ?? "",
			reason: Mn(t, n[1] ?? "")
		});
		case "offline": {
			let e = n[0] === "on" || n[0] === "off";
			return t("hist.offline", {
				state: e ? n[0] ?? "" : "other",
				reason: Mn(t, (e ? n[1] : n[0]) ?? "")
			});
		}
		case "manual_detected": {
			let e = n[0] === "user";
			return t("hist.manual_detected", {
				source: e ? "user" : n[0] ?? "",
				state: (e ? n[2] : n[1]) ?? ""
			});
		}
		case "presence_changed": {
			let [n, r] = e.detail.split("->"), i = (e) => t(`hist.presence.${kn.has(e ?? "") ? e : "unknown"}`);
			return t("hist.presence_changed", {
				from: i(n),
				to: i(r)
			});
		}
		case "skipped": {
			let e = n[0] ?? "", r = (n[1] ?? "").split("~")[0] ?? "";
			return t("hist.skipped", {
				reason: t(En.has(e) ? `hist.skip.${e}` : "hist.skip.other"),
				what: r
			});
		}
		case "config": {
			let e = (n[0] ?? "").startsWith("restore") ? "restore" : n[0] ?? "";
			return t("hist.config", { action: t(On.has(e) ? `hist.action.${e}` : "hist.action.other") });
		}
		case "debounce": return t("hist.debounce", { state: Nn(n[0]) });
		case "external_ignored": return t("hist.external_ignored", { source: Pn(e.detail) });
		case "failed": return t("hist.failed", { state: Nn(n[0]) });
		case "not_reached": return t("hist.not_reached", { reason: Mn(t, n[0] ?? "") });
		case "override_ended": return Dn.has(n[0] ?? "") ? t("hist.override_ended", { reason: t(`hist.ov.${n[0]}`) }) : t("hist.override_ended_plain");
		case "history_gap": return t(n[0] === "offline" ? "hist.history_gap_offline" : "hist.history_gap_unknown");
		default: return t(`hist.${e.kind}`);
	}
}
function In(e, t) {
	if (t === "baseline") return e("hist.action.baseline");
	let n = t.startsWith("restore") ? "restore" : t;
	return e(On.has(n) ? `hist.action.${n}` : "hist.action.other");
}
function Ln(e, t, n) {
	let r = Array.isArray(t) ? t : t ? [t] : [], i = /* @__PURE__ */ new Set(), a = !1;
	for (let e of r) {
		let t = e.split(":").slice(1).join(":"), n = /^groups\.([^.]+)/.exec(t);
		n?.[1] ? i.add(n[1]) : t.startsWith("settings") && (a = !0);
	}
	let o = [...i].map((t) => n(t) ?? e("settings.group_removed"));
	a && o.push(e("settings.title"));
	let s = [...new Set(o)];
	return r.length ? `${s.join(", ")} (${e("settings.changes", { n: r.length })})` : e("settings.no_changes");
}
function Rn(e, t) {
	return N(e.time, t);
}
// src/restore.ts
var zn = (e) => `${e.member_id}|${e.group_id}|${e.other_entity_id}`;
function Bn(e) {
	let t = e ?? {};
	return {
		blocked: !!t.blocked,
		conflicts: Array.isArray(t.conflicts) ? t.conflicts : [],
		missing: Array.isArray(t.missing) ? t.missing : [],
		would_switch: Array.isArray(t.would_switch) ? t.would_switch : []
	};
}
function Vn(e, t, n, r, i) {
	let a = [], o = /* @__PURE__ */ new Set();
	for (let e of t.conflicts) n.has(zn(e)) ? o.add(e.member_id) : a.push(e);
	let s = [], c = [];
	for (let n of t.missing) {
		let t = e.members.find((e) => e.entity_id === n), i = t ? r[t.id] : void 0;
		t && i && i.kind !== "keep" && (i.kind === "remove" ? s.push(t.id) : c.push({
			kind: "replace_here",
			group_id: e.id,
			member_id: t.id,
			entity_id: i.entity_id
		}));
	}
	let l = {
		kind: "restore",
		group_id: e.id
	};
	return o.size && (l.move = [...o]), s.length && (l.drop = s), {
		open: a,
		steps: [l, ...c]
	};
}
function Hn(e, t) {
	let n = t[e.group_id]?.members.find((t) => t.entity_id === e.other_entity_id);
	return n ? {
		id: n.id,
		name: n.decor_name || n.name || n.entity_id,
		on: R(n)
	} : null;
}
function Un(e) {
	let t = e ?? {}, n = Array.isArray(t.errors) ? t.errors : [];
	return {
		valid: t.valid === void 0 ? n.length === 0 : !!t.valid,
		errors: n,
		warnings: Array.isArray(t.warnings) ? t.warnings : [],
		revision: typeof t.revision == "number" ? t.revision : null,
		affected: Array.isArray(t.affected) ? t.affected : [],
		removed_groups: Array.isArray(t.removed_groups) ? t.removed_groups : [],
		skipped: Array.isArray(t.skipped) ? t.skipped : []
	};
}
// src/season.ts
function Wn(e) {
	let t = e % 19, n = Math.floor(e / 100), r = e % 100, i = Math.floor(n / 4), a = n % 4, o = Math.floor((n + 8) / 25), s = Math.floor((n - o + 1) / 3), c = (19 * t + n - i - s + 15) % 30, l = Math.floor(r / 4), u = r % 4, d = (32 + 2 * a + 2 * l - c - u) % 7, f = Math.floor((t + 11 * c + 22 * d) / 451), p = Math.floor((c + d - 7 * f + 114) / 31), m = (c + d - 7 * f + 114) % 31 + 1;
	return Kn(Date.UTC(e, p - 1, m));
}
function Gn(e) {
	let t = Date.UTC(e, 11, 3);
	return Kn(t - new Date(t).getUTCDay() * 864e5);
}
var Kn = (e) => new Date(e).toISOString().slice(0, 10);
function qn(e, t) {
	if (e.type === "fixed") {
		let n = new Date(Date.UTC(t, e.month, 0)).getUTCDate();
		return Kn(Date.UTC(t, e.month - 1, Math.min(e.day, n)));
	}
	let n = e.anchor === "advent_1" ? Gn(t) : Wn(t);
	return Kn(Date.parse(`${n}T00:00:00Z`) + e.offset_days * 864e5);
}
function Jn(e) {
	return e === 2 ? 28 : [
		4,
		6,
		9,
		11
	].includes(e) ? 30 : 31;
}
function Yn(e, t) {
	return {
		...e,
		month: t,
		day: Math.min(e.day, Jn(t))
	};
}
function Xn(e, t) {
	let n = Number(t.slice(0, 4));
	for (let r of [
		n - 1,
		n,
		n + 1
	]) {
		let n = qn(e, r);
		if (n >= t) return n;
	}
	return qn(e, n + 1);
}
// src/components/ds-dialogs.ts
var B = class extends O {
	constructor(...e) {
		super(...e), this.sheet = "", this.newName = "", this.newOccasion = "weihnachten", this.newTemplate = "morning_evening", this.season = null, this.release = null, this.withDevices = !0, this.turnOff = !0, this.results = null, this.configHistory = [], this.userNames = {}, this.restoreInfo = null, this.restoring = !1, this.discardNext = null, this.releaseResolve = null, this.opening = 0, this.afterClose = null;
	}
	static {
		this.styles = [A, c`
      .set {
        display: flex;
        align-items: center;
        gap: 8px 12px;
        flex-wrap: wrap;
        justify-content: space-between;
        min-height: 48px;
        padding-block: 4px;
      }
      .set > span {
        flex: 1 1 14rem;
      }
      ul.plain {
        margin: 0;
        padding-inline-start: 20px;
      }
    `];
	}
	disconnectedCallback() {
		this.cancelRelease(), super.disconnectedCallback();
	}
	cancelRelease() {
		let e = this.releaseResolve;
		this.releaseResolve = null, this.release = null, e?.(!1);
	}
	open(e) {
		this.opening += 1, e === "create" && (this.newName = "", this.newOccasion = "weihnachten", this.newTemplate = "morning_evening"), this.sheet = e;
	}
	async openSeason(e, t) {
		let n = await this.ctx.run(this.ctx.api.seasonDryRun(e, t));
		if (!n) return;
		let r = new Set(n.groups.map((e) => e.group_id)), i = n.groups.reduce((e, t) => e + Number(t.devices_on ?? 0), 0);
		this.season = {
			kind: e,
			occasion: t,
			groups: n.groups,
			picked: r,
			turnOff: i > 0
		}, this.sheet = "season";
	}
	openRelease(e) {
		return this.cancelRelease(), this.release = { ...e }, this.withDevices = !0, this.turnOff = e.devicesOn > 0, this.results = null, this.sheet = "release", new Promise((e) => {
			this.releaseResolve = e;
		});
	}
	openDiscard(e) {
		this.discardNext = e, this.sheet = "discard";
	}
	close() {
		this.shadowRoot?.querySelector(`#${this.sheet}`)?.close();
	}
	closed(e = this.sheet) {
		if (this.sheet && this.sheet !== e) return;
		this.sheet = "", this.restoreInfo = null, this.restoring = !1, this.cancelRelease();
		let t = this.afterClose;
		this.afterClose = null, t?.();
	}
	render() {
		return v`${this.master()} ${this.settings()} ${this.create()} ${this.noticesSheet()} ${this.seasonSheet()} ${this.releaseSheet()} ${this.discardSheet()} ${this.historySheet()}`;
	}
	wrap(e, t, n, r, i = {}) {
		return v`<ds-sheet id=${e} ?open=${this.sheet === e} heading=${t} closeLabel=${this.ctx.t("common.close")} ?full=${i.full} @sheet-closed=${() => this.closed(e)}>
      ${this.sheet === e ? v`${n}${r ? v`<div slot="footer">${r}</div>` : b}` : b}
    </ds-sheet>`;
	}
	master() {
		let { t: e, state: t } = this.ctx, n = !t.master;
		return this.wrap("master", e("master.title"), v`<p class="wrap">${e(n ? "master.resume_text" : "master.pause_text")}</p>`, v`<button class="btn" @click=${() => this.close()}>${e("common.cancel")}</button>
        <button class="btn primary" @click=${async () => {
			await this.ctx.run(this.ctx.api.commandMaster(n), e(n ? "toast.master_on" : "toast.master_off")), this.close();
		}}>${e(n ? "master.resume" : "master.pause")}</button>`);
	}
	settings() {
		let { t: e, state: t, api: n } = this.ctx, r = t.settings, i = (e) => void this.ctx.run(n.settingsSet(e));
		return this.wrap("settings", e("settings.title"), v`<div class="stack">
        <label class="cb"><input type="checkbox" .checked=${r.dawn_rule} @change=${(e) => i({ dawn_rule: e.target.checked })} /><span><b>${e("settings.dawn")}</b><br /><span class="small muted">${e("settings.dawn_hint")}</span></span></label>
        <div class="set"><span><b>${e("settings.history_days")}</b><br /><span class="small muted">${e("settings.history_days_hint")}</span></span><ds-stepper .value=${r.history_days} .min=${1} .max=${90} .step=${1} unit=${e("date.days")} @value-changed=${(e) => i({ history_days: e.detail })}></ds-stepper></div>
        <div class="set"><span><b>${e("settings.echo")}</b><br /><span class="small muted">${e("settings.echo_hint")}</span></span><ds-stepper .value=${r.echo_s} .min=${5} .max=${300} .step=${5} unit="s" @value-changed=${(e) => i({ echo_s: e.detail })}></ds-stepper></div>
        <div class="set"><span><b>${e("settings.settle")}</b><br /><span class="small muted">${e("settings.settle_hint")}</span></span><ds-stepper .value=${r.settle_s} .min=${0} .max=${600} .step=${10} unit="s" @value-changed=${(e) => i({ settle_s: e.detail })}></ds-stepper></div>
        <hr style="border:0;border-top:1px solid var(--ds-line);width:100%" />
        <button class="btn" @click=${() => void this.openHistory()}>${k("history")}${e("settings.undo")}</button>
        <button class="btn" @click=${() => {
			this.close(), setTimeout(() => this.ctx.openSheet("tour"), 320);
		}}>${k("help")}${e("settings.tour")}</button>
        <a class="btn" href="https://github.com/Jakohoho/ha-decor-scheduler#readme" target="_blank" rel="noopener noreferrer">${e("settings.docs")}</a>
      </div>`);
	}
	async openHistory() {
		let { opening: e } = this, t = await this.ctx.run(this.ctx.api.configHistory());
		t && this.sheet === "settings" && e === this.opening && (this.ctx.hass.callWS({ type: "config/auth/list" }).then((e) => this.userNames = Object.fromEntries(e.map((e) => [e.id, e.name]))).catch(() => void 0), this.configHistory = t.entries, this.restoreInfo = null, this.afterClose = () => this.sheet = "history", this.close());
	}
	historySheet() {
		let { t: e, fmt: t, hass: n } = this.ctx, r = (t) => t ? this.userNames[t] ?? e("history.unknown_user") : e("history.unknown_user"), i = (e) => `${P(e, t)}\u00a0${N(e, t)}`, a = this.restoreInfo, o = a?.report, s = o ? o.valid && o.errors.length === 0 : !1, c = () => {
			let t = o?.affected ?? [];
			if (!t.length) return e("settings.restore_affects_none");
			let r = (e) => n.states[e]?.attributes?.friendly_name ?? e;
			return e("settings.restore_affects", { devices: t.map((t) => `${r(t.entity_id)} ${t.state === "on" ? e("settings.state_on") : e("settings.state_off")}`).join(", ") });
		}, l = (e) => this.ctx.state.groups[e]?.name ?? this.ctx.state.archived?.[e]?.name, u = (t) => Ln(e, t.summary, l), d = o ? [...new Set(o.errors.map((t) => Yt(e, t.code)))] : [];
		return this.wrap("history", e("settings.undo"), a && o ? v`<div class="stack">
            ${a.stale ? v`<div class="banner" data-restore="stale">${k("alert")}<span class="wrap">${e("settings.restore_stale")}</span></div>` : b}
            <p class="wrap">${e("settings.restore_text", {
			time: i(a.item.time),
			summary: `${In(e, a.item.action)} – ${u(a.item)}`
		})}</p>
            ${s ? b : v`<div class="banner error" style="flex-direction:column;align-items:stretch" data-restore="errors">
                  <b class="wrap">${e("settings.restore_errors")}</b>
                  ${d.length ? v`<ul class="plain">${d.map((e) => v`<li class="wrap">${e}</li>`)}</ul>` : b}
                </div>`}
            ${o.removed_groups.length ? v`<div class="banner error" style="flex-direction:column;align-items:stretch" data-restore="removed">
                  <b class="wrap">${e("settings.restore_removes")}</b>
                  <ul class="plain">${o.removed_groups.map((e) => v`<li class="wrap">${l(e) ?? e}</li>`)}</ul>
                </div>` : b}
            ${o.skipped.length ? v`<div class="banner" style="flex-direction:column;align-items:stretch" data-restore="skipped">
                  <b class="wrap">${e("settings.restore_skipped")}</b>
                  <ul class="plain">${o.skipped.map((t) => v`<li class="wrap">${l(t.group_id) ?? t.group_id}${t.reason && t.reason !== "group_archived" ? ` (${Yt(e, t.reason)})` : ""}</li>`)}</ul>
                </div>` : b}
            ${s ? v`<p class="wrap">${c()}</p>` : b}
            <p class="small muted wrap">${e("settings.restore_runtime")}</p>
          </div>` : v`<div class="stack">
            ${this.configHistory.length ? b : v`<p class="muted">${e("settings.undo_empty")}</p>`}
            ${this.configHistory.map((t) => v`<div class="card" style="padding:10px 14px"><div class="small muted">${i(t.time)} · ${r(t.user_id)}</div>
                <div class="wrap"><b>${In(e, t.action)}</b> · ${u(t)}</div>
                <button class="btn" style="margin-top:8px" @click=${() => void this.prepareRestore(t)}>${e("settings.restore")}</button></div>`)}
          </div>`, a ? v`<button class="btn" @click=${() => this.restoreInfo = null}>${e("common.back")}</button>
            <button class="btn primary" ?disabled=${!s || this.restoring} @click=${() => void this.doRestore()}>${e("settings.restore")}</button>` : void 0, { full: !0 });
	}
	async prepareRestore(e, t = !1) {
		let n = await this.ctx.run(this.ctx.api.configRestore(e.id, this.ctx.state.revision, !0));
		if (!n) return;
		let r = Un(n), i = r.revision ?? this.ctx.state.revision;
		this.restoreInfo = {
			item: e,
			report: r,
			revision: i,
			stale: t
		};
	}
	async doRestore() {
		let e = this.restoreInfo;
		if (e && e.report.valid && !this.restoring) {
			this.restoring = !0;
			try {
				await this.ctx.api.configRestore(e.item.id, e.revision, !1), this.ctx.toast(this.ctx.t("toast.restored_config")), this.close();
			} catch (t) {
				let n = t;
				if (n.code === "stale_revision") this.ctx.toast(this.ctx.t("settings.restore_stale"), "error"), await this.prepareRestore(e.item, !0);
				else {
					let e = `error.${n.code ?? "error"}`, t = this.ctx.t(e);
					this.ctx.toast(t === e ? this.ctx.t("error.error") : t, "error");
				}
			} finally {
				this.restoring = !1;
			}
		}
	}
	create() {
		let { t: e, state: t } = this.ctx;
		return this.wrap("create", e("groups.new"), v`<div class="stack">
        <label class="field">${e("editor.name")}<input type="text" .value=${this.newName} @input=${(e) => this.newName = e.target.value} /></label>
        <label class="field">${e("editor.occasion")}
          <select @change=${(e) => this.newOccasion = e.target.value}>
            ${Gt.map((t) => v`<option value=${t} ?selected=${this.newOccasion === t}>${e(`occasion.${t}`)}</option>`)}
          </select></label>
        <label class="field">${e("create.template")}
          <select @change=${(e) => this.newTemplate = e.target.value}>
            ${t.templates.map((t) => v`<option value=${t.id} ?selected=${this.newTemplate === t.id}>${t.builtin ? e(`template.${t.id}`) : t.name}</option>`)}
          </select></label>
      </div>`, v`<button class="btn" @click=${() => this.close()}>${e("common.cancel")}</button>
        <button class="btn primary" ?disabled=${!this.newName.trim()} @click=${() => void this.doCreate()}>${e("create.do")}</button>`);
	}
	async doCreate() {
		let e = await this.ctx.run(this.ctx.api.create({
			name: this.newName.trim(),
			occasion: this.newOccasion,
			template: this.newTemplate
		}), this.ctx.t("toast.created"));
		this.close(), e && setTimeout(() => this.ctx.go({
			view: "group",
			id: e.group_id
		}), 320);
	}
	noticesSheet() {
		let { t: e, state: t } = this.ctx, n = pn(t);
		return this.wrap("notices", e("notice.title"), v`<div class="stack">
        ${n.map((t) => v`<button class="banner ${t.severity === "error" ? "error" : t.severity === "info" ? "info" : ""}" style="text-align:start;border:0;min-height:48px" @click=${() => {
			this.close(), setTimeout(() => {
				t.entityId ? this.ctx.openDevice(t.entityId, t.groupId) : t.groupId && this.ctx.go({
					view: "group",
					id: t.groupId
				});
			}, 320);
		}}>
            ${k(t.severity === "info" ? "info" : "alert")}<span class="grow wrap">${e(`notice.${t.kind}`, {
			device: t.memberName ?? t.entityId ?? "",
			group: t.groupName ?? ""
		})}</span>${k("chevronRight")}
          </button>`)}
        ${n.length ? b : v`<p class="muted">${e("notice.none")}</p>`}
      </div>`, void 0, { full: !0 });
	}
	seasonSheet() {
		let { t: e } = this.ctx, t = this.season;
		return this.wrap("season", t ? e(t.kind === "end" ? "season.end_title" : "season.start_title", { occasion: e(`occasion.${t.occasion}`) }) : "", t ? v`<div class="stack">
            ${t.groups.length ? b : v`<p class="muted">${e("season.none")}</p>`}
            ${t.groups.map((n) => v`<label class="cb"><input type="checkbox" .checked=${t.picked.has(n.group_id)} @change=${(e) => {
			let r = new Set(t.picked);
			e.target.checked ? r.add(n.group_id) : r.delete(n.group_id), this.season = {
				...t,
				picked: r
			};
		}} />
                <span class="wrap"><b>${n.name}</b>${t.kind === "end" && n.has_season ? v`<br /><span class="small muted">${e("season.has_own_season", { date: this.restDate(n.group_id) })}</span>` : b}${Number(n.devices_on ?? 0) > 0 ? v`<br /><span class="small muted">${e("season.devices_on", { n: Number(n.devices_on) })}</span>` : b}</span></label>`)}
            ${t.kind === "end" ? v`<p class="small muted">${e("season.end_effect")}</p>
                  <label class="cb"><input type="checkbox" .checked=${t.turnOff} @change=${(e) => this.season = {
			...t,
			turnOff: e.target.checked
		}} /><span>${e("release.turn_off")}</span></label>
                  <p class="small muted">${e("season.paused_hold")}</p>` : v`<p class="small muted">${e("season.start_effect")}</p>`}
          </div>` : b, t ? v`<button class="btn" @click=${() => this.close()}>${e("common.cancel")}</button>
            <button class="btn primary" ?disabled=${!t.picked.size} @click=${() => void this.doSeason()}>${e(t.kind === "end" ? "season.end" : "season.start")}</button>` : void 0);
	}
	restDate(e) {
		let t = this.ctx.state.groups[e]?.config.season;
		if (!t) return "";
		let n = Xn(t.end, this.ctx.today), r = this.ctx.fmt.lang === "pseudo" ? "en" : this.ctx.fmt.lang;
		return new Intl.DateTimeFormat(r, {
			day: "2-digit",
			month: "2-digit",
			timeZone: "UTC"
		}).format(new Date(Date.parse(`${n}T12:00:00Z`) + 864e5));
	}
	async doSeason() {
		let e = this.season;
		if (!e) return;
		let t = [...e.picked], { api: n, t: r } = this.ctx;
		await this.ctx.run(e.kind === "end" ? n.seasonEnd(e.occasion, t, e.turnOff) : n.seasonStart(e.occasion, t), r(e.kind === "end" ? "toast.season_ended" : "toast.season_started")), this.close();
	}
	releaseSheet() {
		let { t: e } = this.ctx, t = this.release, n = t ? e(`release.title_${t.kind}`, { name: t.name }) : "";
		return this.wrap("release", n, t ? this.results ? v`<div class="stack"><p>${e("release.result")}</p>
              <ul class="plain">${this.results.map((t) => v`<li class="wrap">${t.entity_id}: ${e(`release.res_${t.result}`)}</li>`)}</ul></div>` : v`<div class="stack">
              <p class="wrap">${e(`release.text_${t.kind}`, { name: t.name })}</p>
              ${t.kind === "archive" ? v`<div class="stack" role="radiogroup" aria-label=${e("release.archive_mode")}>
                    <label class="cb"><input type="radio" name="wd" .checked=${this.withDevices} @change=${() => this.withDevices = !0} /><span><b>${e("release.with_devices")}</b><br /><span class="small muted">${e("release.with_devices_hint")}</span></span></label>
                    <label class="cb"><input type="radio" name="wd" .checked=${!this.withDevices} @change=${() => this.withDevices = !1} /><span><b>${e("release.without_devices")}</b><br /><span class="small muted">${e("release.without_devices_hint")}</span></span></label>
                  </div>` : b}
              <label class="cb"><input type="checkbox" .checked=${this.turnOff} @change=${(e) => this.turnOff = e.target.checked} /><span><b>${e("release.turn_off")}</b><br /><span class="small muted">${e("release.turn_off_hint")}</span></span></label>
            </div>` : b, t ? this.results ? v`<button class="btn primary" @click=${() => this.close()}>${e("common.close")}</button>` : v`<button class="btn" @click=${() => this.close()}>${e("common.cancel")}</button>
              <button class="btn ${t.kind === "archive" ? "primary" : "danger"}" @click=${() => void this.doRelease()}>${e(`release.do_${t.kind}`)}</button>` : void 0);
	}
	async doRelease() {
		let e = this.release, t = this.releaseResolve;
		if (!e || !t) return;
		this.releaseResolve = null;
		let { api: n, t: r } = this.ctx, i;
		i = e.kind === "archive" ? await this.ctx.run(n.archive(e.groupId, this.withDevices, this.turnOff), r("toast.archived")) : e.kind === "delete" ? await this.ctx.run(n.remove(e.groupId, this.turnOff), r("toast.deleted")) : await this.ctx.run(n.memberRemove(e.groupId, e.memberId ?? "", this.turnOff), r("toast.removed")), this.release !== e || this.sheet !== "release" ? t(!!i) : i ? (t(!0), e.kind !== "remove-member" && (this.afterClose = () => this.ctx.go({ view: "groups" })), this.turnOff && i.results.length ? this.results = i.results : this.close()) : this.releaseResolve = t;
	}
	doDiscard() {
		this.discardNext && (this.afterClose = this.discardNext, this.discardNext = null, this.ctx.dirty.set(!1), this.close());
	}
	discardSheet() {
		let { t: e } = this.ctx;
		return this.wrap("discard", e("discard.title"), v`<p class="wrap">${e("discard.text")}</p>`, v`<button class="btn" @click=${() => this.close()}>${e("discard.stay")}</button>
        <button class="btn danger" @click=${() => this.doDiscard()}>${e("discard.leave")}</button>`);
	}
};
D([E()], B.prototype, "sheet", void 0), D([E()], B.prototype, "newName", void 0), D([E()], B.prototype, "newOccasion", void 0), D([E()], B.prototype, "newTemplate", void 0), D([E()], B.prototype, "season", void 0), D([E()], B.prototype, "release", void 0), D([E()], B.prototype, "withDevices", void 0), D([E()], B.prototype, "turnOff", void 0), D([E()], B.prototype, "results", void 0), D([E()], B.prototype, "configHistory", void 0), D([E()], B.prototype, "userNames", void 0), D([E()], B.prototype, "restoreInfo", void 0), D([E()], B.prototype, "restoring", void 0), B = D([w("ds-dialogs")], B);
// src/components/ds-timebar.ts
var V = class extends C {
	constructor(...e) {
		super(...e), this.soll = [], this.ist = [], this.gaps = [], this.now = null, this.label = "";
	}
	static {
		this.styles = [A, c`
      :host {
        display: block;
      }
      svg.bar {
        display: block;
        width: 100%;
        height: 34px;
        overflow: visible;
      }
      .axis {
        display: flex;
        justify-content: space-between;
        font-size: 0.75rem;
        line-height: 1.2;
        color: var(--ds-text2);
        font-variant-numeric: tabular-nums;
        padding: 0 1px;
      }
      .soll {
        fill: var(--ds-light-soft);
        stroke: var(--ds-light-line);
        stroke-width: 1.5;
      }
      .ist {
        fill: var(--ds-light);
        stroke: var(--ds-light-line); /* auf Hell hebt erst der Rand das Gold vom Plan ab */
        stroke-width: 1.5;
      }
      .track {
        fill: var(--ds-surface);
      }
      /* Die Leiste wird nur in der Breite gedehnt, die Linien sollen trotzdem überall gleich dick sein */
      :is(.soll, .ist, .tick, .now, .gap) {
        vector-effect: non-scaling-stroke;
      }
      .tick {
        stroke: var(--ds-line);
        stroke-width: 1;
      }
      .now {
        stroke: var(--ds-text);
        stroke-width: 2;
      }
      .gap {
        fill: none;
        stroke: var(--ds-warn);
        stroke-width: 2;
        stroke-dasharray: 2 3;
      }
      @media (forced-colors: active) {
        svg.bar {
          forced-color-adjust: none;
        }
        :is(.track, .soll) {
          fill: Canvas;
          stroke: CanvasText;
        }
        :is(.soll, .ist) {
          stroke: Highlight;
        }
        .ist {
          fill: Highlight;
        }
        :is(.tick, .now) {
          stroke: CanvasText;
        }
        .gap {
          stroke: GrayText;
        }
      }
    `];
	}
	render() {
		let e = (e) => Math.max(0, Math.min(1440, e)) / 1440 * 1e3, t = (t, n, r, i) => Ae`<rect class=${n} x=${e(t.from)} y=${r} width=${Math.max(4, e(t.to) - e(t.from))} height=${i} rx="5"></rect>`;
		return v`<svg class="bar" viewBox="0 0 1000 34" preserveAspectRatio="none" role="img" aria-label=${this.label}>
        <rect class="track" x="0" y="8" width="1000" height="18" rx="6"></rect>
        ${[
			250,
			500,
			750
		].map((e) => Ae`<line class="tick" x1=${e} x2=${e} y1="8" y2="26"></line>`)}
        ${this.soll.map((e) => t(e, "soll", 7, 20))}
        ${this.ist.map((e) => t(e, "ist", 10, 14))}
        ${this.gaps.map((t) => Ae`<line class="gap" x1=${e(t.from)} x2=${e(t.to)} y1="17" y2="17"></line>`)}
        ${this.now === null ? "" : Ae`<line class="now" x1=${e(this.now)} x2=${e(this.now)} y1="2" y2="32"></line>`}
      </svg>
      <div class="axis" aria-hidden="true"><span>0</span><span>6</span><span>12</span><span>18</span><span>24</span></div>`;
	}
};
D([T({ attribute: !1 })], V.prototype, "soll", void 0), D([T({ attribute: !1 })], V.prototype, "ist", void 0), D([T({ attribute: !1 })], V.prototype, "gaps", void 0), D([T({ type: Number })], V.prototype, "now", void 0), D([T()], V.prototype, "label", void 0), V = D([w("ds-timebar")], V);
// src/timed.ts
var Zn = [
	5,
	15,
	30,
	60,
	120,
	180,
	360
], Qn = 20160;
function $n(e, t) {
	let n = new Intl.DateTimeFormat("en-US", {
		timeZone: t,
		hourCycle: "h23",
		year: "numeric",
		month: "2-digit",
		day: "2-digit",
		hour: "2-digit",
		minute: "2-digit",
		second: "2-digit"
	}).formatToParts(new Date(e)), r = (e) => Number(n.find((t) => t.type === e)?.value ?? 0);
	return [
		r("year"),
		r("month"),
		r("day"),
		r("hour"),
		r("minute"),
		r("second")
	];
}
function er(e, t) {
	let [n, r, i, a, o, s] = $n(e, t);
	return Date.UTC(n, r - 1, i, a, o, s) - Math.floor(e / 1e3) * 1e3;
}
function tr(e, t, n) {
	let [r, i, a] = e.split("-").map(Number), [o, s] = t.split(":").map(Number);
	if (!n) return new Date(r, i - 1, a, o, s).toISOString();
	let c = Date.UTC(r, i - 1, a, o, s), l = c - er(c, n);
	return l = c - er(l, n), new Date(l).toISOString();
}
function nr(e, t) {
	let n = typeof e == "number" ? e : Date.parse(e), r = (e) => String(e).padStart(2, "0");
	if (!t) {
		let e = new Date(n);
		return {
			date: `${e.getFullYear()}-${r(e.getMonth() + 1)}-${r(e.getDate())}`,
			time: `${r(e.getHours())}:${r(e.getMinutes())}`
		};
	}
	let [i, a, o, s, c] = $n(n, t);
	return {
		date: `${i}-${r(a)}-${r(o)}`,
		time: `${r(s)}:${r(c)}`
	};
}
function rr(e, t) {
	let n = nr(Date.parse(e) + 108e5, t);
	return {
		date: n.date,
		time: `${n.time.slice(0, 2)}:00`
	};
}
function ir(e, t, n) {
	return e.kind === "for" ? new Date(Date.parse(t) + e.minutes * 6e4).toISOString() : e.date && e.time ? tr(e.date, e.time, n) : null;
}
function ar(e, t, n, r) {
	if (e.kind === "for") return !Number.isFinite(e.minutes) || e.minutes < 1 ? "duration_invalid" : e.minutes > r ? "too_far" : null;
	if (!e.date || !e.time) return "until_missing";
	let i = Date.parse(tr(e.date, e.time, n)), a = Date.parse(t);
	return i <= a ? "until_in_past" : (i - a) / 6e4 > r ? "too_far" : null;
}
function or(e, t) {
	return e.kind === "for" ? { duration_s: Math.round(e.minutes * 60) } : { until: tr(e.date, e.time, t) };
}
function sr(e) {
	let t = Math.max(0, Math.round(e)), n = Math.floor(t / 60), r = t % 60, i = [];
	return n && i.push(`${n}\u00a0h`), (r || !i.length) && i.push(`${r}\u00a0min`), i.join(" ");
}
// src/components/ds-timed.ts
var H = class extends O {
	constructor(...e) {
		super(...e), this.open = !1, this.heading = "", this.initialState = !0, this.on = !0, this.choice = {
			kind: "for",
			minutes: 60
		}, this.custom = !1, this.busy = !1, this.opening = 0;
	}
	static {
		this.styles = [A, c`
      .grid {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        align-items: flex-end;
      }
      .grid label.field {
        flex: 1 1 9rem;
      }
      .end {
        font-weight: 700;
      }
    `];
	}
	willUpdate(e) {
		e.has("open") && this.open && (this.opening += 1, this.on = this.initialState, this.custom = !1, this.busy = !1, this.choice = {
			kind: "for",
			minutes: 60
		});
	}
	close() {
		this.shadowRoot?.querySelector("ds-sheet")?.close();
	}
	tz() {
		return this.ctx.fmt.tz;
	}
	untilChoice() {
		return {
			kind: "until",
			...rr(this.ctx.state.now, this.tz())
		};
	}
	endText() {
		let { t: e, fmt: t, state: n } = this.ctx, r = ir(this.choice, n.now, this.tz());
		return !r || Number.isNaN(Date.parse(r)) ? "" : e("timed.ends_at", { when: `${P(r, t)}\u00a0${N(r, t)}` });
	}
	confirm() {
		if (this.busy) return;
		this.busy = !0;
		let e = this.opening;
		this.dispatchEvent(new CustomEvent("timed-confirm", { detail: {
			state: this.on,
			params: or(this.choice, this.tz()),
			done: (t) => {
				e === this.opening && (this.busy = !1, t && this.close());
			}
		} }));
	}
	render() {
		let { t: e } = this.ctx, t = this.choice, n = ar(t, this.ctx.state.now, this.tz(), Qn), r = (e) => !this.custom && t.kind === "for" && t.minutes === e;
		return v`<ds-sheet ?open=${this.open} heading=${this.heading} closeLabel=${e("common.close")} @sheet-closed=${(e) => {
			e.stopPropagation(), this.dispatchEvent(new CustomEvent("timed-closed"));
		}}>
      ${this.open ? v`<div class="stack">
              <div class="seg" role="group" aria-label=${e("timed.state")}>
                <button class="btn chip" aria-pressed=${this.on} @click=${() => this.on = !0}>${e("timed.on")}</button>
                <button class="btn chip" aria-pressed=${!this.on} @click=${() => this.on = !1}>${e("timed.off")}</button>
              </div>
              <div class="small muted">${e("timed.for")}</div>
              <div class="seg" role="group" aria-label=${e("timed.for")}>
                ${Zn.map((e) => v`<button class="btn chip" aria-pressed=${r(e)} @click=${() => {
			this.custom = !1, this.choice = {
				kind: "for",
				minutes: e
			};
		}}>${sr(e)}</button>`)}
                <button class="btn chip" aria-pressed=${this.custom && t.kind === "for"} @click=${() => {
			this.custom = !0, this.choice = {
				kind: "for",
				minutes: t.kind === "for" ? t.minutes : 90
			};
		}}>${e("timed.custom")}</button>
              </div>
              ${this.custom && t.kind === "for" ? v`<ds-stepper .value=${t.minutes} .min=${5} .max=${Qn} .step=${5} .display=${sr} decLabel=${e("common.minus5")} incLabel=${e("common.plus5")}
                    @value-changed=${(e) => this.choice = {
			kind: "for",
			minutes: e.detail
		}}></ds-stepper>` : b}
              <div class="small muted">${e("timed.until")}</div>
              <div class="seg">
                <button class="btn chip" data-until aria-pressed=${t.kind === "until"} @click=${() => {
			this.custom = !1, this.choice = t.kind === "until" ? t : this.untilChoice();
		}}>${e("timed.until_pick")}</button>
              </div>
              ${t.kind === "until" ? v`<div class="grid">
                    <label class="field">${e("timed.date")}<input type="date" .value=${t.date} @change=${(e) => this.choice = {
			...t,
			date: e.target.value
		}} /></label>
                    <label class="field">${e("timed.time")}<input type="time" .value=${t.time} @change=${(e) => this.choice = {
			...t,
			time: e.target.value
		}} /></label>
                  </div>` : b}
              <p class="end wrap" data-timed-end>${n ? v`<span class="tone-error">${e(`timed.problem_${n}`)}</span>` : this.endText()}</p>
              <p class="small muted wrap">${e("timed.temporary_note")}</p>
            </div>
            <div slot="footer">
              <button class="btn" @click=${() => this.close()}>${e("common.cancel")}</button>
              <button class="btn primary" data-timed-confirm ?disabled=${!!n || this.busy} @click=${() => this.confirm()}>${e("timed.do_temporary")}</button>
            </div>` : b}
    </ds-sheet>`;
	}
};
D([T({ type: Boolean })], H.prototype, "open", void 0), D([T()], H.prototype, "heading", void 0), D([T({ type: Boolean })], H.prototype, "initialState", void 0), D([E()], H.prototype, "on", void 0), D([E()], H.prototype, "choice", void 0), D([E()], H.prototype, "custom", void 0), D([E()], H.prototype, "busy", void 0), H = D([w("ds-timed-sheet")], H);
// src/components/ds-device-picker.ts
function cr(e, t, n, r, i) {
	let a = e.assignments.find((e) => !e.archived);
	return t === "replace" ? e.entity_id === i ? { kind: "self" } : e.blocked_by_groups.length ? { kind: "locked" } : a || r.has(e.entity_id) ? {
		kind: "busy",
		group: a?.group_name
	} : { kind: "replace" } : r.has(e.entity_id) ? { kind: "mine" } : e.blocked_by_groups.length ? { kind: "locked" } : a && a.group_id !== n ? {
		kind: "move",
		group: a.group_name
	} : { kind: "add" };
}
var U = class extends O {
	constructor(...e) {
		super(...e), this.open = !1, this.mode = "add", this.groupId = "", this.heading = "", this.have = /* @__PURE__ */ new Set(), this.replacing = "", this.query = "", this.results = [], this.seq = 0;
	}
	static {
		this.styles = [A, c`
      .lock {
        opacity: 0.6;
      }
      .picker-res {
        display: flex;
        gap: 10px;
        align-items: center;
        padding: 8px 0;
        border-top: 1px solid var(--ds-line);
      }
    `];
	}
	willUpdate(e) {
		e.has("open") && this.open && (this.query = "", this.results = [], this.search());
	}
	disconnectedCallback() {
		clearTimeout(this.timer), super.disconnectedCallback();
	}
	close() {
		this.shadowRoot?.querySelector("ds-sheet")?.close();
	}
	async search() {
		let e = ++this.seq, t = await this.ctx.run(this.ctx.api.search(this.query, 40));
		t && e === this.seq && (this.results = t.results);
	}
	pick(e, t) {
		this.dispatchEvent(new CustomEvent("device-picked", { detail: {
			result: e,
			action: t
		} }));
	}
	render() {
		let { t: e } = this.ctx;
		return v`<ds-sheet id="picker" ?open=${this.open} heading=${this.heading} closeLabel=${e("common.close")} full @sheet-closed=${(e) => {
			e.stopPropagation(), this.dispatchEvent(new CustomEvent("picker-closed"));
		}}>
      ${this.open ? v`${this.mode === "replace" ? v`<p class="small muted wrap" style="margin-bottom:10px">${e("replace.hint")}</p>` : b}
            <label class="field"><span class="sr">${e("search.placeholder")}</span>
              <input type="search" .value=${this.query} placeholder=${e("search.placeholder")} @input=${(e) => {
			this.query = e.target.value, clearTimeout(this.timer), this.timer = setTimeout(() => void this.search(), 200);
		}} /></label>
            ${this.results.map((e) => this.row(e))}` : b}
    </ds-sheet>`;
	}
	row(e) {
		let { t } = this.ctx, n = cr(e, this.mode, this.groupId, this.have, this.replacing), r = e.assignments.find((e) => !e.archived);
		return v`<div class="picker-res ${n.kind === "locked" || n.kind === "busy" || n.kind === "self" ? "lock" : ""}" data-entity=${e.entity_id}>
      <div class="grow"><b class="wrap">${e.name ?? e.entity_id}</b>
        <div class="small muted wrap">${[e.area ?? "", e.entity_id].filter(Boolean).join(" · ")}</div>
        ${r ? v`<div class="small wrap">${r.group_name}</div>` : b}
        ${n.kind === "locked" ? v`<div class="small tone-warn wrap">${t("search.blocked_by_groups")}</div>` : b}
        ${n.kind === "busy" ? v`<div class="small tone-warn wrap">${t("replace.busy")}</div>` : b}</div>
      ${n.kind === "mine" ? v`<span class="pill">${t("editor.already_here")}</span>` : n.kind === "self" ? v`<span class="pill">${t("replace.self")}</span>` : n.kind === "move" ? v`<button class="btn" @click=${() => this.pick(e, "move")}>${t("editor.move_here")}</button>` : n.kind === "add" ? v`<button class="btn primary" @click=${() => this.pick(e, "add")}>${t("editor.add")}</button>` : n.kind === "replace" ? v`<button class="btn primary" @click=${() => this.pick(e, "replace")}>${t("replace.do")}</button>` : b}
    </div>`;
	}
};
D([T({ type: Boolean })], U.prototype, "open", void 0), D([T()], U.prototype, "mode", void 0), D([T()], U.prototype, "groupId", void 0), D([T()], U.prototype, "heading", void 0), D([T({ attribute: !1 })], U.prototype, "have", void 0), D([T()], U.prototype, "replacing", void 0), D([E()], U.prototype, "query", void 0), D([E()], U.prototype, "results", void 0), U = D([w("ds-device-picker")], U);
// src/reasons.ts
function lr(e) {
	return e.startsWith("user:") ? "user" : e;
}
function ur(e) {
	return Array.isArray(e.extra) ? Object.fromEntries(e.extra) : { ...e.extra };
}
function dr(e, t, n = !1) {
	if (!e) return "";
	let r = nn(e, t.today, t.fmt), i = r.date ?? (n ? P(e, t.fmt) : null);
	return i ? `${i}\u00a0${r.time}` : r.time;
}
function fr(e, t) {
	return t?.execution === "failed" || e.code === "missing" ? "error" : e.target === null ? "muted" : e.code === "manual" || e.code === "temporary" ? "warn" : e.target ? "on" : "off";
}
function pr(e, t, n) {
	let r = mr(e, t, n);
	return e.notes?.includes("presence_unclear") ? `${r} · ${t.t("reason.presence_unclear")}` : r;
}
function mr(e, t, n) {
	let r = ur(e), i = dr(e.until, t), a = e.target === null ? "none" : e.target ? "on" : "off";
	switch (e.code) {
		case "missing": return t.t("reason.missing", { entity: n?.entity_id ?? "" });
		case "temporary": return t.t("reason.temporary", {
			state: a,
			until: dr(e.until, t, !0)
		});
		case "not_controlled": {
			let e = r.reason || "paused";
			return t.t(`reason.not_controlled.${[
				"master_off",
				"paused",
				"paused_until",
				"subgroup_paused",
				"off_season"
			].includes(e) ? e : "paused"}`, { until: i });
		}
		case "manual": {
			let e = n?.override;
			return t.t("reason.manual", {
				state: a,
				source: lr(r.source || e?.source || "device"),
				since: dr(e?.since ?? r.since ?? null, t),
				until: i
			});
		}
		case "window_excluded": return t.t("reason.window_excluded");
		case "early_end": return t.t("reason.early_end", { until: i });
		case "schedule": return t.t("reason.schedule");
		case "not_today": return t.t("reason.not_today");
		case "away": return t.t("reason.away", { until: i });
		case "early_off_present": return t.t("reason.early_off_present", { until: i });
		case "on_schedule": return t.t("reason.on_schedule", { until: i });
		default: return t.t("reason.unknown", { code: e.code });
	}
}
function hr(e, t) {
	return e.exists ? L(e) ? t("exec.unavailable") : e.execution === "failed" ? t("exec.failed") : e.execution === "pending" ? t("exec.pending") : null : null;
}
var gr = {
	problem: "error",
	paused: "muted",
	off_season: "muted",
	temporary: "on",
	away: "on",
	early_off: "on",
	manual_on: "on",
	manual_off: "on",
	partly_manual: "on",
	switching: "on",
	on_schedule: "on",
	off_schedule: "off",
	not_today: "muted",
	no_devices: "muted"
}, W = class extends O {
	constructor(...e) {
		super(...e), this.target = null, this.explain = null, this.history = [], this.soll = [], this.day = "", this.chainOpen = !0, this.timedOpen = !1, this.pickerOpen = !1, this.loaded = "", this.seenState = null;
	}
	static {
		this.styles = [A, c`
      .chain {
        list-style: none;
        margin: 0;
        padding: 0;
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .chain li {
        display: flex;
        gap: 10px;
        align-items: flex-start;
        font-size: 0.9375rem;
      }
      .chain li > :first-child {
        display: grid;
        place-items: center;
        height: 1.4em; /* Symbol auf Höhe der ersten Textzeile, alle Zeilen gleich hoch */
      }
      .chain .applies {
        font-weight: 700;
        color: var(--ds-accent);
      }
      .chain .not_reached {
        color: var(--ds-text2);
      }
      .week {
        display: flex;
        flex-direction: column;
        gap: 2px;
      }
      button.dayrow {
        all: unset;
        display: grid;
        grid-template-columns: 72px 1fr;
        gap: 8px;
        align-items: center;
        min-height: 48px;
        cursor: pointer;
        border-radius: 8px;
        padding: 0 4px;
      }
      button.dayrow[aria-pressed="true"] {
        background: var(--ds-accent-soft);
      }
      button.dayrow:focus-visible {
        outline: 2px solid var(--ds-accent);
      }
      .events {
        list-style: none;
        margin: 0;
        padding: 0;
        display: flex;
        flex-direction: column;
        gap: 10px;
      }
      .events li {
        display: flex;
        gap: 12px;
      }
      .events time {
        font-variant-numeric: tabular-nums;
        font-weight: 700;
        min-width: 3.2rem;
        flex: none;
      }
      .events .dev {
        color: var(--ds-warn);
      }
      .events .hand {
        color: var(--ds-accent);
      }
    `];
	}
	willUpdate(e) {
		if (e.has("ctx") && this.ctx?.state !== this.seenState) {
			let e = this.seenState === null;
			this.seenState = this.ctx?.state, !e && this.target && this.explain && (clearTimeout(this.reloadTimer), this.reloadTimer = setTimeout(() => void this.load(), 600));
		}
		if (e.has("target") && this.target) {
			let e = `${this.target.entityId}:${this.target.groupId ?? ""}`;
			e !== this.loaded && (this.loaded = e, this.explain = null, this.history = [], this.soll = [], this.day = this.ctx.today, this.load());
		}
		e.has("target") && !this.target && (this.loaded = "");
	}
	updated() {
		if (!this.timedOpen && !this.pickerOpen) return;
		let e = this.chain();
		e?.member && this.ctx.state.groups[e.group_id] || (this.shadowRoot?.querySelector("ds-timed-sheet")?.close(), this.shadowRoot?.querySelector("ds-device-picker")?.close());
	}
	async load() {
		let e = this.target;
		if (!e) return;
		let [t, n] = await Promise.all([this.ctx.run(this.ctx.api.explain(e.entityId, e.groupId)), this.ctx.run(this.ctx.api.deviceHistory(e.entityId, 8))]);
		t && (this.explain = t), n && (this.history = n.entries);
		let r = this.chain();
		if (r) {
			let t = await this.ctx.run(this.ctx.api.preview({
				group_id: r.group_id,
				date: tn(this.ctx.today, -6),
				days: 7
			}));
			t && (this.soll = t.days.flatMap((e) => e.commands).filter((t) => t.entity_id === e.entityId));
		}
	}
	chain() {
		let e = this.target?.groupId;
		return this.explain?.chains.find((t) => !e || t.group_id === e) ?? this.explain?.chains[0];
	}
	untilText(e) {
		if (!e) return "";
		let t = nn(e, this.ctx.today, this.ctx.fmt);
		return `${t.date ?? P(e, this.ctx.fmt)}\u00a0${t.time}`;
	}
	lineCtx() {
		return {
			t: this.ctx.t,
			fmt: this.ctx.fmt,
			today: this.ctx.today
		};
	}
	sheet() {
		return this.shadowRoot?.querySelector("ds-sheet") ?? null;
	}
	async act(e, t) {
		await this.ctx.run(e, t) !== void 0 && this.load();
	}
	render() {
		let { t: e, fmt: t, today: n, state: r } = this.ctx, i = this.target, a = this.chain(), o = a?.member, s = a ? r.groups[a.group_id] : void 0, c = o ? z(o) : i?.entityId ?? "", l = Array.from({ length: 7 }, (e, t) => tn(n, -t)), u = this.history.filter((e) => e.time && new Date(e.time).toLocaleDateString("sv", { timeZone: t.tz }) === this.day).sort((e, t) => e.time.localeCompare(t.time)), d = !!a && fr(a.decision, o) === "error";
		return v`<ds-sheet ?open=${!!i} heading=${c} closeLabel=${e("common.close")} full wide @sheet-closed=${() => this.dispatchEvent(new CustomEvent("device-closed"))}>
      ${this.explain ? a ? v`<div class="stack">
              <div class="small muted wrap">${o?.name ?? ""} · <span class="nb">${i?.entityId}</span></div>
              <div class="small wrap"><b>${a.group_name}</b></div>
              ${o ? v`<div class="banner ${d ? "error" : L(o) ? "" : "info"}">
                    ${k(d || L(o) ? "alert" : "info")}
                    <span class="wrap">${pr(a.decision, this.lineCtx(), o)}${hr(o, e) ? v` · <b>${hr(o, e)}</b>` : b}</span>
                  </div>` : b}
              <details ?open=${this.chainOpen} @toggle=${(e) => this.chainOpen = e.target.open}>
                <summary style="min-height:48px;display:flex;align-items:center;font-weight:700;cursor:pointer">${e("device.chain")}</summary>
                <ol class="chain">
                  ${a.chain.map((t) => v`<li class=${t.result}>
                      <span>${t.result === "passed" ? k("check", !0) : t.result === "applies" ? k("chevronRight", !0) : k("other", !0)}</span>
                      <span class="wrap">${e(`chain.${t.name}`)}</span>
                    </li>`)}
                </ol>
                <p class="small muted" style="margin-top:6px">${e("device.control", { value: a.control.controlled ? e("device.controlled") : e(`reason.not_controlled.${a.control.reason ?? "paused"}`, { until: this.untilText(a.control.until) }) })}</p>
              </details>
              <h3>${e("device.week")}</h3>
              <div class="week">
                ${l.map((e) => {
			let a = un(this.soll, i?.entityId ?? "", e, t), s = o ? dn(this.history, o.id, e, t, r.now, R(o)) : [];
			return v`<button class="dayrow" aria-pressed=${e === this.day} @click=${() => this.day = e}>
                    <span class="small ${e === n ? "" : "muted"}"><b>${en(`${e}T12:00:00Z`, {
				...t,
				tz: "UTC"
			})}</b></span>
                    <ds-timebar .soll=${a} .ist=${s} .now=${e === n ? I(r.now, t) : null} label=${e}></ds-timebar>
                  </button>`;
		})}
              </div>
              <h3>${e("device.events", { date: en(`${this.day}T12:00:00Z`, {
			...t,
			tz: "UTC"
		}) })}</h3>
              ${u.length ? v`<ul class="events">
                    ${u.map((n) => v`<li><time>${Rn(n, t)}</time><span class="wrap ${jn(n.kind)}">${Fn(n, e)}</span></li>`)}
                  </ul>` : v`<p class="muted small">${e("device.no_events")}</p>`}
              ${s && o ? this.actions(s.id, o.id, !!(o.override || o.temporary), R(o), o.exists === !1) : b}
            </div>` : v`<p class="muted">${e("device.unassigned")}</p>
              ${this.explain.assignments.map((t) => v`<p class="small">${e("device.in_archive", { group: t.group_name })}</p>`)}` : v`<p class="muted">${e("common.loading")}</p>`}
    </ds-sheet>
    ${this.subSheets(s?.id ?? "", o)}`;
	}
	actions(e, t, n, r, i) {
		let { t: a } = this.ctx, o = {
			group_id: e,
			member_ids: [t]
		};
		return v`<h3>${a("device.actions")}</h3>
      ${i ? v`<p class="small muted wrap">${a("device.missing_hint")}</p>` : b}
      <div class="seg">
        ${i ? v`<button class="btn primary" data-action="replace" @click=${() => this.pickerOpen = !0}>${k("swap", !0)}${a("replace.btn")}</button>` : b}
        <button class="btn" @click=${() => void this.act(this.ctx.api.commandSwitch({
			...o,
			state: !r
		}), a(r ? "toast.switched_off" : "toast.switched_on"))}>${a(r ? "device.turn_off" : "device.turn_on")}</button>
        <button class="btn" data-action="temporary" @click=${() => this.timedOpen = !0}>${k("clock", !0)}${a("timed.temporary_btn")}</button>
        ${n ? v`<button class="btn primary" @click=${() => void this.act(this.ctx.api.commandClear(o), a("toast.cleared"))}>${k("hand", !0)}${a("device.clear")}</button>` : b}
        <button class="btn danger" @click=${() => {
			this.sheet()?.close(), setTimeout(() => this.ctx.release({
				kind: "remove-member",
				groupId: e,
				memberId: t,
				name: this.explainName(),
				devicesOn: +!!r
			}), 320);
		}}>${k("delete", !0)}${a("device.remove")}</button>
      </div>`;
	}
	subSheets(e, t) {
		let { t: n } = this.ctx, r = t?.id ?? "", i = {
			group_id: e,
			member_ids: [r]
		}, a = new Set((this.ctx.state.groups[e]?.members ?? []).map((e) => e.entity_id));
		return v`<ds-timed-sheet .ctx=${this.ctx} ?open=${this.timedOpen} .initialState=${!t || !R(t)} heading=${n("timed.temporary_title", { name: this.explainName() })}
        @timed-closed=${() => this.timedOpen = !1}
        @timed-confirm=${(e) => void this.temporary(e, i)}></ds-timed-sheet>
      <ds-device-picker .ctx=${this.ctx} ?open=${this.pickerOpen} mode="replace" groupId=${e} replacing=${this.target?.entityId ?? ""} .have=${a}
        heading=${n("replace.title", { name: this.explainName() })} @picker-closed=${() => this.pickerOpen = !1}
        @device-picked=${(t) => void this.replace(t, e, r)}></ds-device-picker>`;
	}
	async temporary(e, t) {
		let n = await this.ctx.run(this.ctx.api.commandTemporary({
			...t,
			state: e.detail.state,
			...e.detail.params
		}).then(() => !0), this.ctx.t("toast.temporary"));
		e.detail.done(!!n), n && this.load();
	}
	async replace(e, t, n) {
		let r = e.target, i = e.detail.result.entity_id;
		await this.ctx.run(this.ctx.api.memberReplace(t, n, i).then(() => !0), this.ctx.t("toast.replaced")) && (r.close(), setTimeout(() => this.ctx.openDevice(i, t), 320));
	}
	explainName() {
		let e = this.chain()?.member;
		return e ? z(e) : this.target?.entityId ?? "";
	}
	close() {
		this.sheet()?.close();
	}
};
D([T({ attribute: !1 })], W.prototype, "target", void 0), D([E()], W.prototype, "explain", void 0), D([E()], W.prototype, "history", void 0), D([E()], W.prototype, "soll", void 0), D([E()], W.prototype, "day", void 0), D([E()], W.prototype, "chainOpen", void 0), D([E()], W.prototype, "timedOpen", void 0), D([E()], W.prototype, "pickerOpen", void 0), W = D([w("ds-device-sheet")], W);
// src/components/ds-entity-picker.ts
function _r(e, t) {
	return String(e[t]?.attributes.friendly_name ?? "").trim() || t;
}
function vr(e, t, n, r) {
	let i = n.toLowerCase().split(/\s+/).filter(Boolean);
	return Object.values(e).filter((e) => t.includes(e.entity_id.split(".")[0] ?? "")).map((t) => ({
		entity_id: t.entity_id,
		name: _r(e, t.entity_id)
	})).filter((e) => i.every((t) => `${e.name} ${e.entity_id}`.toLowerCase().includes(t))).sort((e, t) => e.name.localeCompare(t.name, r) || e.entity_id.localeCompare(t.entity_id));
}
var G = class extends O {
	constructor(...e) {
		super(...e), this.open = !1, this.heading = "", this.domains = [], this.used = /* @__PURE__ */ new Set(), this.query = "";
	}
	static {
		this.styles = [A, c`
      ul {
        list-style: none;
        margin: 12px 0 0;
        padding: 0;
      }
      li + li {
        border-top: 1px solid var(--ds-line);
      }
      li button {
        display: flex;
        align-items: center;
        gap: 12px;
        width: 100%;
        min-height: 56px;
        padding: 8px 4px;
        border: 0;
        background: transparent;
        text-align: start;
      }
      li button[disabled] {
        opacity: 0.6;
        cursor: default;
      }
    `];
	}
	willUpdate(e) {
		e.has("open") && this.open && (this.query = "");
	}
	close() {
		this.shadowRoot?.querySelector("ds-sheet")?.close();
	}
	render() {
		let { t: e, hass: t, fmt: n } = this.ctx, r = this.open ? vr(t.states, this.domains, this.query, n.lang === "pseudo" ? "en" : n.lang) : [], i = [...r.filter((e) => this.used.has(e.entity_id)), ...r.filter((e) => !this.used.has(e.entity_id))];
		return v`<ds-sheet ?open=${this.open} heading=${this.heading} closeLabel=${e("common.close")} full @sheet-closed=${(e) => {
			e.stopPropagation(), this.dispatchEvent(new CustomEvent("picker-closed"));
		}}>
      ${this.open ? v`<label class="field"><span class="sr">${e("presence.search")}</span>
              <input type="search" .value=${this.query} placeholder=${e("presence.search")} @input=${(e) => this.query = e.target.value} /></label>
            ${i.length ? v`<ul>${i.slice(0, 50).map((e) => this.row(e))}</ul>` : v`<p class="muted" style="margin-top:12px" role="status">${e("search.none")}</p>`}
            ${i.length > 50 ? v`<p class="small muted wrap" style="margin-top:12px">${e("presence.more", { n: i.length - 50 })}</p>` : b}` : b}
    </ds-sheet>`;
	}
	row(e) {
		let t = this.used.has(e.entity_id);
		return v`<li><button data-entity=${e.entity_id} ?disabled=${t} @click=${() => this.dispatchEvent(new CustomEvent("entity-picked", { detail: e.entity_id }))}>
      <span class="grow"><b class="wrap">${e.name}</b><br /><span class="small muted wrap">${e.entity_id}</span></span>
      ${k(t ? "check" : "plus")}
    </button></li>`;
	}
};
D([T({ type: Boolean })], G.prototype, "open", void 0), D([T()], G.prototype, "heading", void 0), D([T({ attribute: !1 })], G.prototype, "domains", void 0), D([T({ attribute: !1 })], G.prototype, "used", void 0), D([E()], G.prototype, "query", void 0), G = D([w("ds-entity-picker")], G);
// node_modules/lit-html/directive.js
var yr = {
	ATTRIBUTE: 1,
	CHILD: 2,
	PROPERTY: 3,
	BOOLEAN_ATTRIBUTE: 4,
	EVENT: 5,
	ELEMENT: 6
}, br = (e) => (...t) => ({
	_$litDirective$: e,
	values: t
}), xr = class {
	constructor(e) {}
	get _$AU() {
		return this._$AM._$AU;
	}
	_$AT(e, t, n) {
		this._$Ct = e, this._$AM = t, this._$Ci = n;
	}
	_$AS(e, t) {
		return this.update(e, t);
	}
	update(e, t) {
		return this.render(...t);
	}
}, { I: Sr } = He, Cr = (e) => e, wr = (e) => e.strings === void 0, Tr = () => document.createComment(""), Er = (e, t, n) => {
	let r = e._$AA.parentNode, i = t === void 0 ? e._$AB : t._$AA;
	if (n === void 0) n = new Sr(r.insertBefore(Tr(), i), r.insertBefore(Tr(), i), e, e.options);
	else {
		let t = n._$AB.nextSibling, a = n._$AM, o = a !== e;
		if (o) {
			let t;
			n._$AQ?.(e), n._$AM = e, n._$AP !== void 0 && (t = e._$AU) !== a._$AU && n._$AP(t);
		}
		if (t !== i || o) {
			let e = n._$AA;
			for (; e !== t;) {
				let t = Cr(e).nextSibling;
				Cr(r).insertBefore(e, i), e = t;
			}
		}
	}
	return n;
}, Dr = (e, t, n = e) => (e._$AI(t, n), e), Or = {}, kr = (e, t = Or) => e._$AH = t, Ar = (e) => e._$AH, jr = (e) => {
	e._$AR(), e._$AA.remove();
}, K = br(class extends xr {
	constructor(e) {
		if (super(e), e.type !== yr.PROPERTY && e.type !== yr.ATTRIBUTE && e.type !== yr.BOOLEAN_ATTRIBUTE) throw Error("The `live` directive is not allowed on child or event bindings");
		if (!wr(e)) throw Error("`live` bindings can only contain a single expression");
	}
	render(e) {
		return e;
	}
	update(e, [t]) {
		if (t === y || t === b) return t;
		let n = e.element, r = e.name;
		if (e.type === yr.PROPERTY) {
			if (t === n[r]) return y;
		} else if (e.type === yr.BOOLEAN_ATTRIBUTE) {
			if (!!t === n.hasAttribute(r)) return y;
		} else if (e.type === yr.ATTRIBUTE && n.getAttribute(r) === t + "") return y;
		return kr(e), t;
	}
}), Mr = (e, t, n) => {
	let r = /* @__PURE__ */ new Map();
	for (let i = t; i <= n; i++) r.set(e[i], i);
	return r;
}, q = br(class extends xr {
	constructor(e) {
		if (super(e), e.type !== yr.CHILD) throw Error("repeat() can only be used in text expressions");
	}
	dt(e, t, n) {
		let r;
		n === void 0 ? n = t : t !== void 0 && (r = t);
		let i = [], a = [], o = 0;
		for (let t of e) i[o] = r ? r(t, o) : o, a[o] = n(t, o), o++;
		return {
			values: a,
			keys: i
		};
	}
	render(e, t, n) {
		return this.dt(e, t, n).values;
	}
	update(e, [t, n, r]) {
		let i = Ar(e), { values: a, keys: o } = this.dt(t, n, r);
		if (!Array.isArray(i)) return this.ut = o, a;
		let s = this.ut ??= [], c = [], l, u, d = 0, f = i.length - 1, p = 0, m = a.length - 1;
		for (; d <= f && p <= m;) if (i[d] === null) d++;
		else if (i[f] === null) f--;
		else if (s[d] === o[p]) c[p] = Dr(i[d], a[p]), d++, p++;
		else if (s[f] === o[m]) c[m] = Dr(i[f], a[m]), f--, m--;
		else if (s[d] === o[m]) c[m] = Dr(i[d], a[m]), Er(e, c[m + 1], i[d]), d++, m--;
		else if (s[f] === o[p]) c[p] = Dr(i[f], a[p]), Er(e, i[d], i[f]), f--, p++;
		else if (l === void 0 && (l = Mr(o, p, m), u = Mr(s, d, f)), l.has(s[d])) {
			if (l.has(s[f])) {
				let t = u.get(o[p]), n = t === void 0 ? null : i[t];
				if (n === null) {
					let t = Er(e, i[d]);
					Dr(t, a[p]), c[p] = t;
				} else c[p] = Dr(n, a[p]), Er(e, i[d], n), i[t] = null;
				p++;
			} else jr(i[f]), f--;
		} else jr(i[d]), d++;
		for (; p <= m;) {
			let t = Er(e, c[m + 1]);
			Dr(t, a[p]), c[p++] = t;
		}
		for (; d <= f;) {
			let e = i[d++];
			e !== null && jr(e);
		}
		return this.ut = o, kr(e, c), y;
	}
}), Nr = [
	"brightness",
	"rgb",
	"both"
];
function Pr(e) {
	let t = new Set(e.members.filter((e) => e.entity_id.startsWith("light.")).map((e) => e.id));
	for (let n of e.windows) if (n.light_profiles) {
		for (let e of Object.keys(n.light_profiles)) t.has(e) || delete n.light_profiles[e];
		Object.keys(n.light_profiles).length || delete n.light_profiles;
	}
}
function Fr(e, t) {
	return e.map((e) => ({
		...t === "rgb" ? {} : { brightness: e.brightness ?? 100 },
		...t === "brightness" ? {} : { rgb: e.rgb ?? [
			255,
			255,
			255
		] }
	}));
}
function Ir(e, t) {
	let n = Number(e);
	return e.trim() && Number.isFinite(n) ? Math.min(100, Math.max(1, Math.round(n))) : t;
}
function Lr(e) {
	return "#" + e.map((e) => e.toString(16).padStart(2, "0")).join("");
}
function Rr(e) {
	return [
		1,
		3,
		5
	].map((t) => Number.parseInt(e.slice(t, t + 2), 16));
}
var zr = class extends C {
	constructor(...e) {
		super(...e), this.lights = [], this.profiles = {}, this.pending = "";
	}
	static {
		this.styles = [A, c`
      :host { display: block; min-width: 0; }
      details { border-top: 1px solid var(--ds-line); padding-top: 6px; }
      summary { cursor: pointer; min-height: 48px; padding: 13px 0; font-weight: 600; }
      p { margin: 0; }
      .profiles { display: grid; gap: 8px; padding: 4px 0; }
      .profile { border: 1px solid var(--ds-line); border-radius: 12px; padding: 8px; min-width: 0; }
      .profile-head, .point, .label-value { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
      .profile-head strong { flex: 1 1 7rem; }
      .mode { width: auto; min-width: 0; }
      .point + .point { border-top: 1px solid var(--ds-line); }
      .point { padding: 2px 0; }
      .point-name { flex: 1 1 4rem; }
      input[type="number"] { width: 4.5rem; padding: 0 6px; }
      input[type="color"] {
        width: 44px; height: 44px; padding: 4px;
        border: 1px solid var(--ds-line); border-radius: 10px;
        background: var(--ds-card); cursor: pointer;
      }
    `];
	}
	change(e, t) {
		this.dispatchEvent(new CustomEvent("light-profile-changed", { detail: {
			id: e,
			points: t
		} }));
	}
	point(e, t, n, r) {
		let { t: i } = this, a = t.length === 1 ? i("light_profile.fixed") : i("light_profile.point", { percent: Math.round(r * 100 / (t.length - 1)) }), o = (n) => this.change(e, t.map((e, t) => t === r ? {
			...e,
			...n
		} : e));
		return v`<div class="point" role="group" aria-label=${a}>
      <span class="point-name small muted">${a}</span>
      ${n.brightness === void 0 ? b : v`<label class="label-value">
        <span class="small">${i("light_profile.brightness_pct")}</span>
        <input type="number" min="1" max="100" step="1" .value=${K(String(n.brightness))} @change=${(e) => {
			let t = e.target, r = Ir(t.value, n.brightness);
			t.value = String(r), o({ brightness: r });
		}} /></label>`}
      ${n.rgb === void 0 ? b : v`<input type="color" aria-label=${i("light_profile.rgb")} .value=${K(Lr(n.rgb))}
        @change=${(e) => o({ rgb: Rr(e.target.value) })} />`}
      ${t.length < 2 ? b : v`<button type="button" class="icon-btn" aria-label=${i("light_profile.remove_point", { point: a })}
        @click=${() => this.change(e, t.filter((e, t) => t !== r))}>${k("delete")}</button>`}
    </div>`;
	}
	profile(e, t, n) {
		let { t: r } = this, i = n[0].rgb ? n[0].brightness === void 0 ? "rgb" : "both" : "brightness";
		return v`<section class="profile" aria-label=${t}>
      <div class="profile-head">
        <strong class="wrap">${t}</strong>
        <select class="mode" aria-label=${r("light_profile.controls")} @change=${(t) => {
			let r = t.target.value;
			this.change(e, r ? Fr(n, r) : []);
		}}>
          <option value="">${r("light_profile.none")}</option>
          ${Nr.map((e) => v`<option value=${e} ?selected=${e === i}>${r(e === "rgb" ? "light_profile.color_only" : "light_profile." + e)}</option>`)}
        </select>
        <button type="button" class="icon-btn" aria-label=${r("light_profile.remove", { name: t })} @click=${() => this.change(e, [])}>${k("delete")}</button>
      </div>
      ${n.map((t, r) => this.point(e, n, t, r))}
      <button type="button" class="btn ghost" ?disabled=${n.length >= 12}
        @click=${() => this.change(e, [...n, structuredClone(n[n.length - 1])])}>${k("plus")}${r("light_profile.add_point")}</button>
    </section>`;
	}
	render() {
		if (!this.lights.length) return b;
		let { t: e, profiles: t } = this, n = (e) => Object.hasOwn(t, e) && !!t[e].length, r = this.lights.filter(({ id: e }) => n(e)), i = this.lights.filter(({ id: e }) => !n(e));
		return v`<details>
      <summary>${e("light_profile.title")}${r.length ? v` <span class="small muted">(${r.length})</span>` : b}</summary>
      <div class="profiles">
        <p class="small muted wrap">${e("light_profile.help")}</p>
        ${q(r, (e) => e.id, ({ id: e, name: n }) => this.profile(e, n, t[e]))}
        ${i.length ? v`<select aria-label=${e("light_profile.add")} @change=${(e) => {
			let t = e.target, n = t.value;
			t.value = "", this.pending = n;
		}}>
          <option value="" disabled selected>${e("light_profile.add")}</option>
          ${i.map(({ id: e, name: t }) => v`<option value=${e}>${t}</option>`)}
        </select>` : b}
        ${i.filter((e) => e.id === this.pending).map(({ id: t, name: n }) => v`
          <div class="profile-head">
            <strong class="wrap">${n}</strong>
            <select class="mode" aria-label=${e("light_profile.controls")} @change=${(e) => {
			let n = e.target.value;
			this.pending = "", n && this.change(t, Fr([{}], n));
		}}>
              <option value="">${e("light_profile.none")}</option>
              ${Nr.map((t) => v`<option value=${t}>${e(t === "rgb" ? "light_profile.color_only" : "light_profile." + t)}</option>`)}
            </select>
            <button type="button" class="icon-btn" aria-label=${e("common.close")} @click=${() => this.pending = ""}>${k("close")}</button>
          </div>`)}
      </div>
    </details>`;
	}
};
D([T({ attribute: !1 })], zr.prototype, "t", void 0), D([T({ attribute: !1 })], zr.prototype, "lights", void 0), D([T({ attribute: !1 })], zr.prototype, "profiles", void 0), D([E()], zr.prototype, "pending", void 0), zr = D([w("ds-light-profiles")], zr);
// src/template.ts
function Br(e) {
	return e.windows ?? e.config?.windows ?? null;
}
function Vr(e, t) {
	let n = new Set(t.map((e) => e.id)), r = [];
	for (let t of e.subgroups) {
		for (let e of t.excluded_windows) n.has(e) || r.push({
			subgroup_id: t.id,
			subgroup: t.name,
			window_id: e,
			kind: "excluded"
		});
		for (let [e, i] of Object.entries(t.early_end)) n.has(e) || r.push({
			subgroup_id: t.id,
			subgroup: t.name,
			window_id: e,
			kind: "early_end",
			early: i
		});
	}
	return r;
}
function Hr(e) {
	let t = new Set(e.windows.map((e) => e.id));
	for (let n of e.subgroups) n.excluded_windows = n.excluded_windows.filter((e) => t.has(e)), n.early_end = Object.fromEntries(Object.entries(n.early_end).filter(([e]) => t.has(e)));
}
function Ur(e, t) {
	e.windows = e.windows.filter((e) => e.id !== t), Hr(e);
}
function Wr(e, t, n) {
	e.windows = structuredClone(t).map((e) => ({
		...e,
		id: e.id || n()
	})), Hr(e);
}
// src/names.ts
function Gr(e, t) {
	switch (t.kind) {
		case "main": return {
			group_id: e,
			only_main: !0
		};
		case "subgroup": return {
			group_id: e,
			subgroup_id: t.id
		};
		case "member": return {
			group_id: e,
			member_id: t.id
		};
		default: return { group_id: e };
	}
}
var Kr = (e) => e.kind === "subgroup" || e.kind === "member" ? `${e.kind}:${e.id}` : e.kind;
function qr(e) {
	let [t, n] = e.split(":");
	return (t === "subgroup" || t === "member") && n ? {
		kind: t,
		id: n
	} : t === "main" ? { kind: "main" } : { kind: "group" };
}
// src/components/ds-group-editor.ts
var Jr = () => crypto.getRandomValues(/* @__PURE__ */ new Uint32Array(1))[0].toString(16).padStart(8, "0"), Yr = Array.from({ length: 12 }, (e, t) => t + 1), Xr = {
	tracker: ["person", "device_tracker"],
	motion: ["binary_sensor"],
	helper: [
		"input_boolean",
		"binary_sensor",
		"schedule"
	]
};
function Zr() {
	return {
		id: Jr(),
		label: "",
		start: {
			type: "time",
			time: "18:00",
			not_before: null,
			not_after: null
		},
		end: {
			type: "time",
			time: "23:00",
			not_before: null,
			not_after: null
		},
		end_next_day: !1,
		weekdays: null
	};
}
var J = class extends O {
	constructor(...e) {
		super(...e), this.draft = null, this.base = "", this.baseRevision = 0, this.open = /* @__PURE__ */ new Set(), this.advanced = !1, this.helpOpen = /* @__PURE__ */ new Set(), this.undoWindows = null, this.templateAsk = null, this.preview = [], this.previewIssues = [], this.previewMode = "today", this.report = null, this.saving = !1, this.pickerOpen = !1, this.replacing = null, this.moreOpen = !1, this.namesDialog = null, this.textDialog = "", this.remoteChanged = !1, this.openSubs = /* @__PURE__ */ new Set(), this.entityPick = null, this.groupId = "", this.seq = 0, this.savedAt = 0;
	}
	static {
		this.styles = [A, c`
      :host {
        display: block;
      }
      .page {
        display: flex;
        flex-direction: column;
        gap: 12px;
        padding: 12px 16px 24px;
        max-width: 1100px;
        margin: 0 auto;
      }
      .top {
        display: flex;
        align-items: center;
        gap: 4px;
        flex-wrap: wrap;
        margin-inline: -8px; /* am Handy stehen Zurück und ⋮ unter Menü und ⋮ der Kopfzeile */
      }
      @media (max-width: 640px) {
        .top { display: grid; grid-template-columns: 48px minmax(0, 1fr) 48px; }
        .top h1 { font-size: 1.25rem; text-align: center; }
      }
      .summary-text { margin-top: 3px; }
      .cols {
        display: flex;
        flex-direction: column;
        gap: 12px;
      }
      .blocks {
        display: flex;
        flex-direction: column;
        gap: 12px;
        min-width: 0;
      }
      @container (min-width: 870px) {
        .cols {
          flex-direction: row;
          align-items: flex-start;
        }
        .blocks {
          flex: 1 1 60%;
        }
        .preview {
          flex: 0 0 340px;
          position: sticky;
          top: 12px;
        }
      }
      details.block {
        background: var(--ds-card);
        border: 1px solid var(--ds-line);
        border-radius: var(--ds-radius);
      }
      details.block > summary {
        list-style: none;
        cursor: pointer;
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 8px 12px;
        min-height: 56px;
      }
      /* Das Tippziel darf in den Innenabstand ragen, sonst wären Blöcke mit „?“ höher als die übrigen */
      details.block > summary .icon-btn {
        margin-block: -4px;
      }
      details.block > summary::-webkit-details-marker {
        display: none;
      }
      details.block[open] > summary {
        border-bottom: 1px solid var(--ds-line);
      }
      details.block > summary .ic {
        width: 36px;
        height: 36px;
        border-radius: var(--ds-radius-in);
        background: var(--ds-surface);
        color: var(--ds-text);
        display: grid;
        place-items: center;
        flex: none;
      }
      .block-summary {
        min-width: 0;
      }
      .summary-text {
        display: block;
        overflow-wrap: anywhere;
        white-space: normal;
      }
      .preview-errors {
        padding: 8px 12px;
      }
      /* Aufbau in drei Ebenen: Block (offen: farbiger Kopf) → getönte Fläche → weiße Abschnitte mit eigener Kopfzeile */
      details.block {
        overflow: clip;
      }
      details.block[open] > summary {
        background: var(--ds-accent-soft);
      }
      .inner {
        padding: 12px;
        display: flex;
        flex-direction: column;
        gap: 14px;
        background: color-mix(in srgb, var(--ds-text) 4%, var(--ds-card));
      }
      .sect,
      details.sub {
        border: 1px solid var(--ds-line);
        border-radius: var(--ds-radius-in);
        background: var(--ds-card);
        overflow: clip;
      }
      .sect > header {
        display: flex;
        align-items: center;
        gap: 8px;
        min-height: 48px;
        padding: 4px 4px 4px 12px;
        border-bottom: 1px solid var(--ds-line);
        background: var(--ds-surface);
      }
      .sect > header .title {
        flex: 1 1 auto;
        min-width: 0;
        font-size: 1rem;
        font-weight: 700;
      }
      .sect > .body {
        display: flex;
        flex-direction: column;
        padding: 0 12px;
      }
      /* Zusammengehörige Einstellungen als Zeile, dazwischen Linien */
      .sect > .body > .line {
        display: flex;
        flex-direction: column;
        gap: 6px;
        padding: 12px 0;
      }
      .sect > .body > .line + .line {
        border-top: 1px solid var(--ds-line);
      }
      .sect > .body > .member-row {
        flex-direction: row;
        flex-wrap: wrap;
        align-items: flex-end;
      }
      .member-row .field {
        min-width: 9rem;
      }
      .tools {
        display: flex;
        flex: none;
      }
      .icon-btn[disabled] {
        opacity: 0.35;
        cursor: default;
      }
      .line > b.cap {
        font-size: 0.875rem;
      }
      details.sub {
        border-inline-start: 4px solid var(--ds-outline);
      }
      details.sub > summary {
        list-style: none;
        cursor: pointer;
        display: flex;
        align-items: center;
        gap: 10px;
        min-height: 56px;
        padding: 10px 12px;
      }
      details.sub > summary::-webkit-details-marker {
        display: none;
      }
      details.sub[open] > summary {
        border-bottom: 1px solid var(--ds-line);
        background: var(--ds-accent-soft);
      }
      details.sub > .inner {
        gap: 12px;
      }
      details[open] > summary > svg.icon:last-child {
        transform: rotate(180deg);
      }
      .pills {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
      }
      label.opt {
        display: flex;
        align-items: flex-start;
        gap: 10px;
      }
      label.opt .switch {
        height: 32px;
      }
      .source {
        display: flex;
        align-items: center;
        gap: 4px;
      }
      .source .pick {
        flex: 1 1 auto;
        min-width: 0;
        justify-content: space-between;
        text-align: start;
        border-radius: var(--ds-radius-in);
        padding: 6px 12px;
        font-weight: 400;
      }
      .occasion {
        position: relative;
      }
      .occasion select {
        appearance: none;
        padding-inline-end: 40px;
      }
      .occasion::after {
        content: "";
        position: absolute;
        inset-inline-end: 18px;
        bottom: 21px;
        width: 7px;
        height: 7px;
        border: solid currentColor;
        border-width: 0 2px 2px 0;
        transform: rotate(45deg);
        pointer-events: none;
      }
      @media (forced-colors: active) {
        .occasion select { appearance: auto; }
        .occasion::after { display: none; }
      }
      .wd {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
      }
      .wd button {
        min-width: 48px;
        min-height: 48px;
        padding: 0 8px;
        border-radius: 24px;
      }
      .savebar {
        position: sticky;
        bottom: 0;
        z-index: 3;
        background: var(--ds-card-solid);
        border: 1px solid var(--ds-line);
        border-radius: var(--ds-radius);
        box-shadow: 0 -4px 16px rgb(0 0 0 / 0.15);
        padding: 12px 12px calc(12px + env(safe-area-inset-bottom, 0px) * 0);
        display: flex;
        flex-wrap: wrap;
        gap: 10px 12px;
        align-items: center;
      }
      .savebar .msg {
        flex: 1 1 200px;
        min-width: 0;
      }
      .pvrow {
        display: grid;
        grid-template-columns: 3.4rem 1fr;
        gap: 10px;
        padding: 6px 0;
        border-top: 1px solid var(--ds-line);
      }
      .pvrow:first-of-type {
        border-top: 0;
      }
      .computed {
        font-weight: 600;
        font-size: 0.8125rem;
      }
    `];
	}
	setGroup(e) {
		e === this.groupId && this.draft || (this.groupId = e, this.savedAt = 0, this.draft = null, this.load());
	}
	view() {
		return this.ctx.state.groups[this.groupId];
	}
	needsSetup(e) {
		return !e.config.members.length || !e.config.name.trim();
	}
	load(e = this.view()) {
		if (!e) return;
		this.draft || (this.open = new Set(this.needsSetup(e) ? ["devices", "when"] : []), this.helpOpen = /* @__PURE__ */ new Set(), this.openSubs = /* @__PURE__ */ new Set(), this.preview = [], this.previewIssues = [], this.previewMode = "today");
		let t = this.ctx.dirty.take(this.groupId);
		t ? (this.draft = t.draft, this.base = t.base, this.baseRevision = t.revision, this.remoteChanged = e.revision !== t.revision, this.report = null, this.ctx.dirty.set(!0), this.schedule()) : (this.undoWindows = null, this.draft = structuredClone(e.config), this.base = JSON.stringify(e.config), this.baseRevision = e.revision, this.remoteChanged = !1, this.report = null, this.ctx.dirty.set(!1), this.schedule());
	}
	isDirty() {
		return !!this.draft && JSON.stringify(this.draft) !== this.base;
	}
	willUpdate(e) {
		if (e.has("ctx") && this.ctx) {
			let e = this.view();
			!this.draft && e ? this.load() : this.saving || this.checkRevision();
		}
	}
	checkRevision() {
		if (this.ctx.state.revision < this.savedAt) return;
		let e = this.view();
		e && this.draft && e.revision !== this.baseRevision && (this.isDirty() ? this.remoteChanged = !0 : this.load());
	}
	disconnectedCallback() {
		clearTimeout(this.timer), this.draft && this.isDirty() && this.ctx?.dirty.keep({
			groupId: this.groupId,
			draft: this.draft,
			base: this.base,
			revision: this.baseRevision
		}), this.ctx?.dirty.set(!1), super.disconnectedCallback();
	}
	mutate(e) {
		if (!this.draft) return;
		let t = structuredClone(this.draft);
		e(t), Pr(t), this.draft = t, this.ctx.dirty.set(this.isDirty()), this.schedule();
	}
	schedule() {
		clearTimeout(this.timer), this.timer = setTimeout(() => void this.refresh(), 350);
	}
	async refresh() {
		let e = this.draft;
		if (!e) return;
		let t = ++this.seq, n = this.baseRevision, [r, i] = await Promise.all([this.ctx.api.preview({
			config: e,
			date: this.ctx.today,
			days: 7
		}).catch(() => null), this.isDirty() ? this.ctx.api.validate({
			version: 1,
			groups: [e]
		}, this.ctx.state.revision).catch(() => null) : Promise.resolve(null)]);
		t === this.seq && e === this.draft && (r && (this.preview = r.days, this.previewIssues = r.issues), n === this.baseRevision && (this.report = i));
	}
	toggleBlock(e, t) {
		if (this.open.has(e) === t) return;
		let n = new Set(this.open);
		t ? n.add(e) : n.delete(e), this.open = n;
	}
	async save() {
		if (!this.draft || this.saving) return;
		let e = this.draft, t = JSON.stringify(e);
		this.saving = !0;
		let n = await this.ctx.run(this.ctx.api.update(e, this.baseRevision), this.ctx.t("toast.saved"));
		if (this.saving = !1, !n) {
			this.checkRevision();
			return;
		}
		this.savedAt = n.revision, this.undoWindows = null, this.base = t, this.baseRevision = n.group_revision ?? n.revision, this.remoteChanged = !1;
		let r = this.isDirty();
		this.ctx.dirty.set(r), this.report = null, this.checkRevision(), r && this.schedule();
	}
	discard() {
		this.load();
	}
	block(e, t, n, r, i) {
		return v`<details class="block" ?open=${this.open.has(e)} @toggle=${(t) => this.toggleBlock(e, t.currentTarget.open)} data-block=${e}>
      <summary>
        <span class="ic">${k(t)}</span>
        <span class="grow block-summary"><b>${n}</b><span class="small muted summary-text" title=${r}>${r}</span></span>
        ${this.helpButton(e, n)}
        ${k("chevronDown")}
      </summary>
      <div class="inner">${this.helpText(e)}${i()}</div>
    </details>`;
	}
	sect(e, t, n = b, r = 2) {
		return v`<section class="sect"><header><div class="title wrap" role="heading" aria-level=${r}>${e}</div>${n}</header><div class="body">${t}</div></section>`;
	}
	helpButton(e, t) {
		let { t: n } = this.ctx, r = this.helpOpen.has(e);
		return v`<button class="icon-btn help" data-help=${e} aria-expanded=${r} aria-label=${n("editor.help_of", { name: t })} @click=${(t) => {
			t.preventDefault(), t.stopPropagation();
			let n = new Set(this.helpOpen);
			r ? n.delete(e) : n.add(e), this.helpOpen = n, r || this.toggleBlock(e, !0);
		}}>${k("help")}</button>`;
	}
	helpText(e) {
		return this.helpOpen.has(e) ? v`<div class="banner info helptext" data-helptext=${e}><span class="wrap">${this.ctx.t(`editor.help_${e}`)}</span></div>` : b;
	}
	edgeText(e) {
		let { t } = this.ctx;
		if (e.type === "time") return (e.time ?? "").slice(0, 5);
		let n = t(e.event === "sunrise" ? "edge.sunrise" : "edge.sunset");
		return e.offset_min ? `${n} ${rn(e.offset_min)}` : n;
	}
	shortList(e, t) {
		return e.slice(0, 2).map(t).join(" · ") + (e.length > 2 ? ` +${e.length - 2}` : "");
	}
	windowSummary(e) {
		let { t } = this.ctx;
		return e.windows.length ? this.shortList(e.windows, (e) => e.label || `${this.edgeText(e.start)}–${this.edgeText(e.end)}`) + (e.season ? ` · ${t("editor.season_on")}` : "") : t("editor.when_none");
	}
	computed(e) {
		let t = this.preview[0]?.windows.find((t) => t.window_id === e.id);
		return t ? t.skipped ? this.ctx.t("editor.window_skipped", { reason: Xt(this.ctx.t, t.skipped) }) : !t.start || !t.end ? "" : this.ctx.t("editor.computed", {
			start: N(t.start, this.ctx.fmt),
			end: N(t.end, this.ctx.fmt)
		}) : "";
	}
	devicesBlock(e) {
		let { t } = this.ctx, n = [...e.members].sort((e, t) => e.order - t.order), r = this.view(), i = n.length ? this.shortList(n, (e) => String(e.decor_name || this.ctx.hass.states[e.entity_id]?.attributes?.friendly_name || e.entity_id)) : t("editor.no_devices");
		return this.block("devices", "bulb", t("editor.devices", { n: n.length }), i, () => v`
      ${n.map((t, i) => this.memberRow(e, t, i, n.length, r))}
      <button class="btn" @click=${() => this.openPicker()}>${k("plus")}${t("editor.add_devices")}</button>
      <div class="row" style="flex-wrap:wrap">
        <button class="btn ghost" data-action="names" @click=${() => void this.resetNames({ kind: "group" })}>${t("editor.names_reset")}</button>
      </div>`);
	}
	memberRow(e, t, n, r, i) {
		let { t: a } = this.ctx, o = this.ctx.hass.states[t.entity_id], s = i?.members.find((e) => e.id === t.id), c = o?.attributes?.friendly_name ?? s?.name ?? t.entity_id, l = t.decor_name || c;
		return v`<div data-member=${t.id}>${this.sect(l, v`
      <label class="field line">${a("editor.decor_name")}
        <input type="text" .value=${t.decor_name} placeholder=${c} @change=${(e) => this.mutate((n) => {
			let r = n.members.find((e) => e.id === t.id);
			r && (r.decor_name = e.target.value.trim());
		})} />
        <span class="small muted wrap">${c} · <span class="nb">${t.entity_id}</span>${o ? b : v` · <b class="tone-error">${a("editor.device_missing")}</b>`}</span>
      </label>
      <div class="line member-row">
        ${e.subgroups.length ? v`<label class="field grow">${a("editor.subgroup")}
              <select .value=${K(t.subgroup_id ?? "")} @change=${(e) => this.mutate((n) => {
			let r = n.members.find((e) => e.id === t.id);
			r && (r.subgroup_id = e.target.value || null);
		})}>
                <option value="" ?selected=${!t.subgroup_id}>${a("editor.main_part")}</option>
                ${q(e.subgroups, (e) => e.id, (e) => v`<option value=${e.id} ?selected=${t.subgroup_id === e.id}>${e.name || a("editor.subgroup_unnamed")}</option>`)}
              </select></label>` : b}
        <span class="tools">
          <button class="icon-btn" aria-label=${a("editor.move_up")} ?disabled=${n === 0} @click=${() => this.moveMember(t.id, -1)}>${k("up")}</button>
          <button class="icon-btn" aria-label=${a("editor.move_down")} ?disabled=${n === r - 1} @click=${() => this.moveMember(t.id, 1)}>${k("down")}</button>
          ${s ? v`<button class="icon-btn" data-action="replace" aria-label=${a("replace.btn_of", { name: l })} @click=${() => this.openPicker(t)}>${k("swap")}</button>` : b}
        </span>
      </div>`, v`<button class="icon-btn" aria-label=${a("editor.remove_device", { name: l })} @click=${() => void this.removeMember(t)}>${k("delete")}</button>`)}</div>`;
	}
	moveMember(e, t) {
		this.mutate((n) => {
			let r = [...n.members].sort((e, t) => e.order - t.order), i = r.findIndex((t) => t.id === e), a = i + t;
			if (i < 0 || a < 0 || a >= r.length) return;
			let o = r[i], s = r[a];
			o && s && (r[i] = s, r[a] = o, r.forEach((e, t) => e.order = t), n.members = r);
		});
	}
	async removeMember(e) {
		let t = this.view()?.members.find((t) => t.id === e.id);
		if (t) {
			let n = this.beforeImmediate();
			if (!await this.ctx.release({
				kind: "remove-member",
				groupId: this.groupId,
				memberId: e.id,
				name: z(t),
				devicesOn: +!!R(t)
			})) return;
			await this.syncSaved((t) => {
				t.members = t.members.filter((t) => t.id !== e.id);
			}, n);
		} else this.mutate((t) => t.members = t.members.filter((t) => t.id !== e.id));
	}
	openPicker(e = null) {
		this.replacing = e, this.pickerOpen = !0;
	}
	onPick(e) {
		let { result: t, action: n } = e.detail;
		n === "add" ? this.addToDraft(t) : n === "move" ? this.moveHere(t) : this.replacing && this.replaceMember(this.replacing, t);
	}
	async replaceMember(e, t) {
		let n = this.shadowRoot?.querySelector("ds-device-picker"), r = this.beforeImmediate();
		await this.ctx.run(this.ctx.api.memberReplace(this.groupId, e.id, t.entity_id).then(() => !0), this.ctx.t("toast.replaced")) && (n?.close(), await this.syncSaved((n) => {
			let r = n.members.find((t) => t.id === e.id);
			r && (r.entity_id = t.entity_id);
		}, r));
	}
	beforeImmediate() {
		return {
			remote: this.remoteChanged,
			expected: this.baseRevision + 1
		};
	}
	async syncSaved(e, t) {
		if (!this.draft) return;
		let n = await this.ctx.api.state().catch(() => null), r = n?.groups[this.groupId];
		if (!r || !this.draft) return;
		if (!this.isDirty()) {
			this.savedAt = n.revision, this.load(r);
			return;
		}
		let i = structuredClone(this.draft);
		e(i), Pr(i), this.draft = i;
		let a = JSON.parse(this.base);
		e(a), Pr(a), this.base = JSON.stringify(a), this.remoteChanged = t.remote || r.revision !== t.expected, !this.remoteChanged && n && (this.baseRevision = r.revision, this.savedAt = n.revision), this.ctx.dirty.set(this.isDirty()), this.schedule();
	}
	addToDraft(e) {
		this.mutate((t) => {
			t.members.some((t) => t.entity_id === e.entity_id) || t.members.push({
				id: Jr(),
				entity_id: e.entity_id,
				decor_name: "",
				subgroup_id: null,
				order: t.members.length
			});
		}), this.ctx.toast(this.ctx.t("toast.device_added_draft"));
	}
	async moveHere(e) {
		let t = this.beforeImmediate(), n = await this.ctx.run(this.ctx.api.memberAdd({
			group_id: this.groupId,
			entity_id: e.entity_id,
			move: !0
		}), this.ctx.t("toast.moved"));
		if (!n || !this.draft) return;
		let r = (await this.ctx.api.state().catch(() => null))?.groups[this.groupId]?.config.members.find((e) => e.id === n.member_id);
		r && await this.syncSaved((e) => {
			e.members.some((e) => e.id === r.id) || e.members.push({ ...r });
		}, t);
	}
	whenBlock(e) {
		let { t, state: n } = this.ctx, r = n.occasions.find((t) => t.id === e.occasion)?.season ?? null;
		return this.block("when", "clock", t("editor.when"), this.windowSummary(e), () => v`
      ${this.sect(t("editor.templates"), v`<div class="line">
        <div class="seg">
          ${n.templates.map((e) => ({
			tpl: e,
			windows: Br(e)
		})).filter((e) => e.windows !== null).map(({ tpl: e, windows: n }) => v`<button class="btn chip" data-template=${e.id} @click=${() => this.applyTemplate(n, e.builtin ? t(`template.${e.id}`) : e.name)}>${e.builtin ? t(`template.${e.id}`) : e.name}</button>`)}
        </div>
        ${this.undoWindows ? v`<div class="banner info" style="margin-top:8px"><span class="grow wrap">${t("toast.template_applied")}</span><button class="btn" @click=${() => this.undoTemplate()}>${t("common.undo")}</button></div>` : b}
      </div>`)}
      ${q(e.windows, (e) => e.id, (t) => this.windowItem(e, t))}
      <button class="btn" @click=${() => this.mutate((e) => e.windows.push(Zr()))}>${k("plus")}${t("editor.add_window")}</button>
      ${this.sect(t("editor.season_title"), v`<div class="line">
        <label class="cb"><input type="checkbox" .checked=${!!e.season} @change=${(e) => this.toggleSeason(e.target.checked, r)} /><span><b>${t("editor.season")}</b><br /><span class="small muted">${t("editor.season_hint")}</span></span></label>
        ${e.season ? v`${this.dateSpec(t("editor.season_from"), e.season.start, (e) => this.mutate((t) => t.season && (t.season.start = e)))}
              ${this.dateSpec(t("editor.season_to"), e.season.end, (e) => this.mutate((t) => t.season && (t.season.end = e)))}
              ${r ? v`<button class="btn ghost" @click=${() => this.mutate((e) => e.season = structuredClone(r))}>${t("editor.season_suggest")}</button>` : b}` : b}
      </div>`)}
      <label class="cb"><input type="checkbox" .checked=${this.advanced} @change=${(e) => this.advanced = e.target.checked} /><span>${t("editor.advanced")}</span></label>`);
	}
	applyTemplate(e, t) {
		if (!this.draft) return;
		let n = Vr(this.draft, e);
		n.length ? this.templateAsk = {
			name: t,
			windows: e,
			loss: n
		} : this.doApplyTemplate(e);
	}
	doApplyTemplate(e) {
		let t = {
			windows: structuredClone(this.draft?.windows ?? []),
			subgroups: structuredClone(this.draft?.subgroups ?? [])
		};
		this.mutate((t) => Wr(t, e, Jr)), this.undoWindows = t;
	}
	undoTemplate() {
		let e = this.undoWindows;
		e && (this.mutate((t) => {
			t.windows = e.windows, t.subgroups = e.subgroups;
		}), this.undoWindows = null);
	}
	lossText(e) {
		let { t } = this.ctx, n = this.draft?.windows.find((t) => t.id === e.window_id), r = n ? `${n.label || t("editor.window_unnamed")} (${this.edgeText(n.start)}–${this.edgeText(n.end)})` : t("editor.window_unnamed"), i = e.subgroup || t("editor.subgroup_unnamed");
		if (e.kind === "excluded") return t("template.loss_excluded", {
			subgroup: i,
			window: r
		});
		let a = e.early;
		return t("template.loss_early", {
			subgroup: i,
			window: r,
			what: a?.type === "before_end" ? t("template.early_before", { n: a.minutes ?? 0 }) : a?.type === "sun" ? `${t(a.event === "sunrise" ? "edge.sunrise" : "edge.sunset")}${a.offset_min ? ` ${rn(a.offset_min)}` : ""}` : (a?.time ?? "").slice(0, 5)
		});
	}
	renderTemplateAsk() {
		let { t: e } = this.ctx, t = this.templateAsk, n = () => this.shadowRoot?.querySelector("#template")?.close();
		return v`<ds-sheet id="template" ?open=${!!t} heading=${e("template.ask_title", { name: t?.name ?? "" })} closeLabel=${e("common.close")} @sheet-closed=${() => this.templateAsk = null}>
      ${t ? v`<p class="wrap">${e("template.ask_text", { n: t.loss.length })}</p>
            <ul data-template-loss>${t.loss.map((e) => v`<li class="wrap">${this.lossText(e)}</li>`)}</ul>
            <p class="small muted wrap">${e("template.ask_undo")}</p>
            <div slot="footer"><button class="btn" @click=${n}>${e("common.cancel")}</button>
              <button class="btn primary" data-action="template-apply" @click=${() => {
			this.doApplyTemplate(t.windows), n();
		}}>${e("template.apply")}</button></div>` : b}
    </ds-sheet>`;
	}
	toggleSeason(e, t) {
		this.mutate((n) => {
			n.season = e ? structuredClone(t) ?? {
				start: {
					type: "fixed",
					month: 12,
					day: 1
				},
				end: {
					type: "fixed",
					month: 12,
					day: 31
				}
			} : null;
		});
	}
	windowItem(e, t) {
		let { t: n, hass: r } = this.ctx, i = (e) => this.mutate((n) => {
			let r = n.windows.find((e) => e.id === t.id);
			r && e(r);
		}), a = $r(r.language), o = new Set(t.weekdays ?? [
			0,
			1,
			2,
			3,
			4,
			5,
			6
		]), s = this.computed(t);
		return v`<div data-window=${t.id}>${this.sect(v`${t.label || n("editor.window_unnamed")} <span class="small muted">${this.edgeText(t.start)}–${this.edgeText(t.end)}</span>`, v`
      <label class="field line">${n("editor.window_name")}<input type="text" .value=${t.label} @change=${(e) => i((t) => t.label = e.target.value)} /></label>
      <div class="line"><b class="cap">${n("editor.start")}</b>
        <ds-edge .t=${n} .edge=${t.start} ?advanced=${this.advanced} label=${n("editor.start")} @edge-changed=${(e) => i((t) => t.start = e.detail)}></ds-edge></div>
      <div class="line"><b class="cap">${n("editor.end")}</b>
        <ds-edge .t=${n} .edge=${t.end} ?advanced=${this.advanced} label=${n("editor.end")} @edge-changed=${(e) => i((t) => t.end = e.detail)}></ds-edge>
      <label class="cb"><input type="checkbox" .checked=${t.end_next_day} @change=${(e) => i((t) => t.end_next_day = e.target.checked)} /><span>${n("editor.end_next_day")}</span></label></div>
      <div class="line"><b class="cap">${n("editor.weekdays")}</b><div class="wd" role="group" aria-label=${n("editor.weekdays")}>
        ${a.map((e, t) => v`<button class="btn chip" aria-pressed=${o.has(t)} @click=${() => i((e) => {
			let n = new Set(e.weekdays ?? [
				0,
				1,
				2,
				3,
				4,
				5,
				6
			]);
			n.has(t) ? n.delete(t) : n.add(t), e.weekdays = n.size === 7 ? null : [...n].sort();
		})}>${e}</button>`)}
      </div>${s ? v`<div class="computed">${s}</div>` : b}</div>
      <ds-light-profiles .t=${n} .profiles=${t.light_profiles ?? {}}
        .lights=${e.members.filter((e) => e.entity_id.startsWith("light.")).map((e) => ({
			id: e.id,
			name: e.decor_name || r.states[e.entity_id]?.attributes?.friendly_name || e.entity_id
		}))}
        @light-profile-changed=${(e) => i((t) => {
			let { id: n, points: r } = e.detail;
			r.length ? t.light_profiles = {
				...t.light_profiles,
				[n]: r
			} : t.light_profiles && delete t.light_profiles[n];
		})}></ds-light-profiles>`, v`<button class="icon-btn" aria-label=${n("editor.remove_window")} @click=${() => this.mutate((e) => Ur(e, t.id))}>${k("delete")}</button>`)}</div>`;
	}
	dateSpec(e, t, n) {
		let { t: r, hass: i } = this.ctx, a = t.type === "fixed" ? "fixed" : t.anchor, o = (e) => new Intl.DateTimeFormat(i.language, {
			month: "long",
			timeZone: "UTC"
		}).format(new Date(Date.UTC(2025, e - 1, 1)));
		return v`<div class="stack" style="gap:6px" role="group" aria-label=${e}>
      <span class="small muted">${e}</span>
      <div class="row" style="flex-wrap:wrap">
        <select style="width:auto;min-width:9rem" aria-label=${e} .value=${K(a)} @change=${(e) => {
			let t = e.target.value;
			n(t === "fixed" ? {
				type: "fixed",
				month: 12,
				day: 1
			} : {
				type: "movable",
				anchor: t,
				offset_days: 0
			});
		}}>
          <option value="fixed" ?selected=${a === "fixed"}>${r("date.fixed")}</option>
          <option value="advent_1" ?selected=${a === "advent_1"}>${r("date.advent_1")}</option>
          <option value="easter_sunday" ?selected=${a === "easter_sunday"}>${r("date.easter_sunday")}</option>
        </select>
        ${t.type === "fixed" ? v`<select style="width:auto" aria-label=${r("date.day")} .value=${K(String(t.day))} @change=${(e) => n({
			...t,
			day: Number(e.target.value)
		})}>
                ${Array.from({ length: Jn(t.month) }, (e, t) => t + 1).map((e) => v`<option value=${e} ?selected=${t.day === e}>${e}.</option>`)}
              </select>
              <select style="width:auto" aria-label=${r("date.month")} .value=${K(String(t.month))} @change=${(e) => n(Yn(t, Number(e.target.value)))}>
                ${Yr.map((e) => v`<option value=${e} ?selected=${t.month === e}>${o(e)}</option>`)}
              </select>` : v`<ds-stepper .value=${t.offset_days} .min=${-200} .max=${200} .step=${1} unit=${r("date.days")} decLabel=${r("common.minus1")} incLabel=${r("common.plus1")}
              @value-changed=${(e) => n({
			...t,
			offset_days: e.detail
		})}></ds-stepper>`}
      </div>
    </div>`;
	}
	howBlock(e) {
		let { t } = this.ctx, n = (e) => t(`pattern.${e.mode}`), r = `${t("editor.on")}: ${n(e.pattern.on)} · ${t("editor.off")}: ${e.pattern.off.like_on ? t("pattern.like_on") : n(e.pattern.off)}`;
		return this.block("how", "list", t("editor.how"), r, () => v`
      ${this.sect(t("editor.on"), v`<div class="line">${this.stepEditor(t("editor.on"), e.pattern.on, (e) => this.mutate((t) => e(t.pattern.on)), !1)}</div>`)}
      ${this.sect(t("editor.off"), v`<div class="line"><label class="cb"><input type="checkbox" .checked=${!!e.pattern.off.like_on} @change=${(e) => this.mutate((t) => t.pattern.off.like_on = e.target.checked)} /><span>${t("pattern.off_like_on")}</span></label>
      ${e.pattern.off.like_on ? b : this.stepEditor(t("editor.off"), e.pattern.off, (e) => this.mutate((t) => e(t.pattern.off)), !0)}
      ${this.advanced ? v`<label class="cb"><input type="checkbox" .checked=${!!e.pattern.off.reverse} @change=${(e) => this.mutate((t) => t.pattern.off.reverse = e.target.checked)} /><span>${t("pattern.reverse")}</span></label>` : b}</div>`)}`);
	}
	stepEditor(e, t, n, r) {
		let { t: i } = this.ctx, a = (e) => e >= 60 && e % 60 == 0 ? `${e / 60}\u00a0min` : `${e}\u00a0s`, o = t.interval ?? {
			type: "fixed",
			seconds: 30
		};
		return v`<div class="stack">
      <div class="seg" role="group" aria-label=${e}>
        ${[
			"simultaneous",
			"sequential",
			"random"
		].map((e) => v`<button class="btn chip" aria-pressed=${t.mode === e} @click=${() => n((t) => {
			t.mode = e, e !== "simultaneous" && !t.interval && (t.interval = {
				type: "fixed",
				seconds: 30
			});
		})}>${i(`pattern.${e}`)}</button>`)}
      </div>
      ${t.mode === "simultaneous" ? b : v`<div class="seg" role="group" aria-label=${i("pattern.interval")}>
              <button class="btn chip" aria-pressed=${o.type === "fixed"} @click=${() => n((e) => e.interval = {
			type: "fixed",
			seconds: o.seconds ?? 30
		})}>${i("pattern.fixed")}</button>
              <button class="btn chip" aria-pressed=${o.type === "random"} @click=${() => n((e) => e.interval = {
			type: "random",
			min_s: 60,
			max_s: 300
		})}>${i("pattern.random_interval")}</button>
            </div>
            ${o.type === "fixed" ? v`<ds-stepper .value=${o.seconds ?? 30} .min=${0} .max=${3600} .step=${30} .display=${a} decLabel=${i("common.minus30s")} incLabel=${i("common.plus30s")} @value-changed=${(e) => n((t) => t.interval = {
			type: "fixed",
			seconds: e.detail
		})}></ds-stepper>` : v`<div class="row" style="flex-wrap:wrap"><span class="small muted">${i("pattern.between")}</span>
                  <ds-stepper .value=${o.min_s ?? 60} .min=${0} .max=${3600} .step=${30} .display=${a} @value-changed=${(e) => n((t) => t.interval = {
			type: "random",
			min_s: e.detail,
			max_s: Math.max(e.detail, o.max_s ?? 300)
		})}></ds-stepper>
                  <span class="small muted">${i("pattern.and")}</span>
                  <ds-stepper .value=${o.max_s ?? 300} .min=${0} .max=${3600} .step=${30} .display=${a} @value-changed=${(e) => n((t) => t.interval = {
			type: "random",
			min_s: Math.min(o.min_s ?? 60, e.detail),
			max_s: e.detail
		})}></ds-stepper></div>`}`}
      ${this.advanced && !r ? v`<div class="row" style="flex-wrap:wrap"><span class="small muted">${i("pattern.jitter")}</span>
            <ds-stepper .value=${t.jitter_min} .min=${0} .max=${120} .step=${5} unit="min" @value-changed=${(e) => n((t) => t.jitter_min = e.detail)}></ds-stepper></div>` : b}
    </div>`;
	}
	presenceSummary(e) {
		let { t } = this.ctx;
		if (e.mode === "none") return t("presence.none_summary");
		let n = this.shortList(e.sources, (e) => _r(this.ctx.hass.states, e.entity_id));
		return `${t(`presence.${e.mode}`)}${n ? ` · ${n}` : ""}`;
	}
	presenceBlock(e) {
		let { t } = this.ctx;
		return this.block("presence", "walk", t("editor.presence"), this.presenceSummary(e.presence), () => this.presenceEditor(e.presence, null, (e) => this.mutate((t) => e(t.presence))));
	}
	presenceEditor(e, t, n) {
		let { t: r } = this.ctx, i = t === null ? "presence:group" : `presence:sub:${t}`, a = t === null ? 2 : 3;
		return v`
      ${this.sect(r("presence.rule"), v`<div class="line" role="radiogroup" aria-label=${r("editor.presence")}>
        ${[
			"none",
			"only_when_present",
			"early_off_when_present"
		].map((t) => v`<label class="cb"><input type="radio" name=${i} .checked=${K(e.mode === t)} @change=${() => n((e) => {
			e.mode = t, t === "early_off_when_present" && !e.early_off_at && (e.early_off_at = {
				type: "time",
				time: "22:30",
				not_before: null,
				not_after: null
			});
		})} /><span><b>${r(`presence.${t}`)}</b><br /><span class="small muted">${r(`presence.${t}_hint`)}</span></span></label>`)}
      </div>
      ${e.mode === "early_off_when_present" ? v`<div class="line"><b class="cap">${r("presence.early_off_at")}</b>
            <ds-edge .t=${r} .edge=${e.early_off_at ?? {
			type: "time",
			time: "22:30"
		}} label=${r("presence.early_off_at")} @edge-changed=${(e) => n((t) => t.early_off_at = e.detail)}></ds-edge></div>` : b}`, b, a)}
      ${e.mode === "none" ? b : this.sect(r("presence.sources"), v`
              ${e.sources.map((e, r) => this.sourceRow(e, r, t, n))}
              <div class="line">
                ${e.sources.length ? b : v`<p class="small tone-warn">${r("presence.need_source")}</p>`}
                <div class="seg">
                  ${[
			"tracker",
			"motion",
			"helper"
		].map((e) => v`<button class="btn" data-add-source=${e} @click=${() => this.entityPick = {
			sub: t,
			kind: e,
			current: null
		}}>${k("plus", !0)}${r(`presence.add_${e}`)}</button>`)}
                </div>
                <p class="small muted wrap">${r("presence.bedroom_hint")}</p>
              </div>`, b, a)}`;
	}
	sourceRow(e, t, n, r) {
		let { t: i, hass: a } = this.ctx, o = (e) => r((n) => {
			let r = n.sources[t];
			r && e(r);
		}), s = _r(a.states, e.entity_id);
		return v`<div class="line" data-source=${e.entity_id}>
      <b class="cap">${i(`presence.kind_${e.kind}`)}</b>
      <div class="source">
        <button class="btn pick" aria-label=${i("presence.change", { name: s || i("presence.choose") })} @click=${() => this.entityPick = {
			sub: n,
			kind: e.kind,
			current: e.entity_id
		}}>
          <span class="grow">${s ? v`<b class="wrap">${s}</b>${s === e.entity_id ? b : v`<br /><span class="small muted wrap">${e.entity_id}</span>`}` : i("presence.choose")}</span>${k("search", !0)}
        </button>
        <button class="icon-btn" aria-label=${i("presence.remove_source_of", { name: s })} @click=${() => r((e) => e.sources.splice(t, 1))}>${k("delete")}</button>
      </div>
      ${e.kind === "motion" ? v`<div class="row" style="flex-wrap:wrap"><span class="small muted">${i("presence.absent_after")}</span>
            <ds-stepper .value=${e.absent_after_min ?? 90} .min=${5} .max=${720} .step=${5} unit="min" @value-changed=${(e) => o((t) => t.absent_after_min = e.detail)}></ds-stepper></div>` : b}
      ${e.kind === "helper" ? v`<label class="field">${i("presence.present_when")}
            <select .value=${K(e.present_when_on === !1 ? "off" : "on")} @change=${(e) => o((t) => t.present_when_on = e.target.value === "on")}>
              <option value="on" ?selected=${e.present_when_on !== !1}>${i("presence.when_on")}</option>
              <option value="off" ?selected=${e.present_when_on === !1}>${i("presence.when_off")}</option>
            </select></label>` : b}
      ${e.kind === "tracker" ? v`<p class="small muted">${i("presence.tracker_note")}</p>` : b}
    </div>`;
	}
	pickTarget(e) {
		let t = this.entityPick;
		if (!t || !e) return null;
		let n = e.subgroups.find((e) => e.id === t.sub), r = t.sub === null ? e.presence : n?.presence === "own" ? n.presence_config : null;
		return !r || r.mode === "none" || t.current !== null && !r.sources.some((e) => e.entity_id === t.current && e.kind === t.kind) ? null : r;
	}
	applyPick(e) {
		let t = this.entityPick;
		if (!t) return;
		let { kind: n } = t;
		this.mutate((r) => {
			let i = this.pickTarget(r);
			if (!i || i.sources.some((t) => t.entity_id === e)) return;
			let a = i.sources.find((e) => e.entity_id === t.current && e.kind === n);
			a ? a.entity_id = e : i.sources.push({
				entity_id: e,
				kind: n,
				...n === "motion" ? { absent_after_min: 90 } : {},
				...n === "helper" ? { present_when_on: !0 } : {}
			});
		});
	}
	updated() {
		this.entityPick && !this.pickTarget(this.draft) && this.shadowRoot?.querySelector("ds-entity-picker")?.close();
	}
	renderEntityPicker() {
		let { t: e } = this.ctx, t = this.entityPick, n = new Set(this.pickTarget(this.draft)?.sources.map((e) => e.entity_id));
		return v`<ds-entity-picker .ctx=${this.ctx} ?open=${!!t} heading=${t ? e(`presence.kind_${t.kind}`) : ""}
      .domains=${t ? Xr[t.kind] : []} .used=${n} @picker-closed=${() => this.entityPick = null}
      @entity-picked=${(e) => {
			this.applyPick(e.detail), e.target.close();
		}}></ds-entity-picker>`;
	}
	subgroupsBlock(e) {
		let { t } = this.ctx, n = e.subgroups.length ? this.shortList(e.subgroups, (e) => e.name || t("editor.subgroup_unnamed")) : t("editor.subgroups_empty_short");
		return this.block("subgroups", "group", t("editor.subgroups", { n: e.subgroups.length }), n, () => v`
      ${e.subgroups.length ? b : v`<p class="muted">${t("editor.subgroups_explain")}</p>`}
      ${q(e.subgroups, (e) => e.id, (t) => this.subgroupItem(e, t))}
      <button class="btn" @click=${() => this.addSubgroup()}>${k("plus")}${t("editor.add_subgroup")}</button>`);
	}
	addSubgroup() {
		let e = Jr();
		this.mutate((t) => t.subgroups.push({
			id: e,
			name: "",
			excluded_windows: [],
			early_end: {},
			presence: "inherit",
			presence_config: null
		})), this.openSubs = new Set(this.openSubs).add(e);
	}
	removeSubgroup(e) {
		this.mutate((t) => {
			t.subgroups = t.subgroups.filter((t) => t.id !== e), t.members.forEach((t) => {
				t.subgroup_id === e && (t.subgroup_id = null);
			});
		});
	}
	rulesSummary(e, t) {
		let { t: n } = this.ctx, r = e.windows.filter((e) => t.excluded_windows.includes(e.id)).map((e) => e.label || n("editor.window_unnamed"));
		return [
			r.length ? n("editor.sub_without", { windows: r.join(", ") }) : "",
			e.windows.some((e) => t.early_end[e.id] && !t.excluded_windows.includes(e.id)) ? n("editor.early_end") : "",
			t.presence === "own" && t.presence_config ? this.presenceSummary(t.presence_config) : t.presence === "none" ? `${n("editor.presence")}: ${n("editor.presence_none")}` : ""
		].filter(Boolean).join(" · ") || n("editor.sub_no_rules");
	}
	showDevices() {
		this.toggleBlock("devices", !0), this.updateComplete.then(() => this.shadowRoot?.querySelector("[data-block=\"devices\"]")?.scrollIntoView({ block: "start" }));
	}
	subgroupItem(e, t) {
		let { t: n } = this.ctx, r = this.view(), i = (e) => this.mutate((n) => {
			let r = n.subgroups.find((e) => e.id === t.id);
			r && e(r);
		}), a = (e) => (e?.members ?? []).filter((e) => e.subgroup_id === t.id).map((e) => e.entity_id).sort().join(), o = !!r?.config.subgroups.some((e) => e.id === t.id), s = o && a(r?.config) === a(e), c = r?.automation.subgroups[t.id] ?? !0, l = t.rules_enabled !== !1, u = e.members.filter((e) => e.subgroup_id === t.id).sort((e, t) => e.order - t.order), d = t.name || n("editor.subgroup_unnamed"), f = (e) => e.decor_name || (this.ctx.hass.states[e.entity_id]?.attributes?.friendly_name ?? e.entity_id), p = l ? b : v`<span class="pill warn">${n("editor.sub_rules_ignored")}</span>`;
		return v`<details class="sub" data-subgroup=${t.id} ?open=${this.openSubs.has(t.id)} @toggle=${(e) => {
			let n = new Set(this.openSubs);
			e.currentTarget.open ? n.add(t.id) : n.delete(t.id), n.size !== this.openSubs.size && (this.openSubs = n);
		}}>
      <summary>
        <span class="grow block-summary"><b class="wrap">${d}</b>
          <span class="small muted summary-text">${n("editor.devices_n", { n: u.length })} · ${this.rulesSummary(e, t)}</span>
          ${l && c ? b : v`<span class="pills" style="margin-top:6px">${p}${c ? b : v`<span class="pill warn">${n("group.automation")} ${n("group.automation_off")}</span>`}</span>`}
        </span>
        ${k("chevronDown")}
      </summary>
      <div class="inner">
        ${this.sect(n("editor.sub_general"), v`
          <label class="field line">${n("editor.subgroup_name")}<input type="text" .value=${t.name} @change=${(e) => i((t) => t.name = e.target.value)} /></label>
          <div class="line"><b class="cap">${n("editor.devices", { n: u.length })}</b>
            ${u.length ? v`<div class="pills">${u.map((e) => v`<span class="pill wrap">${f(e)}</span>`)}</div>` : v`<p class="small muted wrap" data-assign-hint>${n("editor.sub_assign_hint")}</p>`}
            <div class="seg">
              <button class="btn" data-action="sub-assign" @click=${() => this.showDevices()}>${k("bulb", !0)}${n("editor.sub_assign")}</button>
              ${o && u.length ? v`<button class="btn ghost" data-action="sub-names" @click=${() => void this.resetNames({
			kind: "subgroup",
			id: t.id
		})}>${n("names.reset_subgroup")}</button>` : b}
            </div>
          </div>`, v`<button class="icon-btn" aria-label=${n("editor.remove_subgroup_of", { name: d })} @click=${() => this.removeSubgroup(t.id)}>${k("delete")}</button>`, 3)}
        ${this.sect(n("group.automation"), v`
          <label class="opt line" style="flex-direction:row"><span class="switch"><input type="checkbox" role="switch" data-switch="rules" .checked=${K(l)} @change=${(e) => {
			let t = e.target.checked;
			i((e) => {
				t ? delete e.rules_enabled : e.rules_enabled = !1;
			});
		}} /></span><span><b>${n("editor.sub_rules_on")}</b><br /><span class="small muted">${n("editor.sub_rules_hint")}</span></span></label>
          <label class="opt line" style="flex-direction:row"><span class="switch"><input type="checkbox" role="switch" data-switch="automation" .checked=${K(c)} ?disabled=${!s} @change=${async (e) => {
			await this.ctx.run(this.ctx.api.commandAutomation(this.groupId, e.target.checked, t.id)), this.requestUpdate(), this.isDirty() && this.schedule();
		}} /></span><span><b>${n("editor.sub_auto_on")}</b><br /><span class="small muted">${n("editor.sub_auto_hint")} ${n(s ? "editor.sub_auto_now" : "editor.sub_auto_unsaved")}</span></span></label>`, b, 3)}
        ${e.windows.length ? this.sect(n("editor.subgroup_windows"), e.windows.map((e) => this.subgroupWindow(t, e, i)), p, 3) : b}
        ${this.sect(n("editor.subgroup_presence"), v`<div class="line">
          <select aria-label=${n("editor.subgroup_presence")} .value=${K(t.presence)} @change=${(e) => i((t) => {
			let n = e.target.value;
			t.presence = n, n === "own" && !t.presence_config && (t.presence_config = {
				mode: "only_when_present",
				early_off_at: null,
				sources: []
			});
		})}>
            <option value="inherit" ?selected=${t.presence === "inherit"}>${n("editor.presence_inherit")}</option>
            <option value="own" ?selected=${t.presence === "own"}>${n("editor.presence_own")}</option>
            <option value="none" ?selected=${t.presence === "none"}>${n("editor.presence_none")}</option>
          </select></div>`, p, 3)}
        ${t.presence === "own" && t.presence_config ? this.presenceEditor(t.presence_config, t.id, (e) => i((t) => t.presence_config && e(t.presence_config))) : b}
      </div>
    </details>`;
	}
	subgroupWindow(e, t, n) {
		let { t: r } = this.ctx, i = e.excluded_windows.includes(t.id), a = e.early_end[t.id];
		return v`<div class="line">
      <label class="cb"><input type="checkbox" .checked=${!i} @change=${(e) => n((n) => {
			n.excluded_windows = e.target.checked ? n.excluded_windows.filter((e) => e !== t.id) : [...n.excluded_windows, t.id];
		})} /><span class="wrap"><b>${t.label || r("editor.window_unnamed")}</b> <span class="small muted">${this.edgeText(t.start)}–${this.edgeText(t.end)}</span></span></label>
      ${i ? b : v`<div class="row" style="flex-wrap:wrap;padding-inline-start:36px"><span class="small muted">${r("editor.early_end")}</span>
            <select style="width:auto" aria-label=${r("editor.early_end")} data-early=${t.id} .value=${K(a ? a.type === "before_end" ? "before_end" : "at" : "none")} @change=${(e) => n((n) => {
			let r = e.target.value;
			r === "none" ? delete n.early_end[t.id] : r === "before_end" ? n.early_end[t.id] = {
				type: "before_end",
				minutes: 60
			} : n.early_end[t.id] = {
				type: "time",
				time: "22:00"
			};
		})}>
              <option value="none" ?selected=${!a}>${r("editor.early_none")}</option>
              <option value="before_end" ?selected=${a?.type === "before_end"}>${r("editor.early_before_end")}</option>
              <option value="at" ?selected=${a?.type === "time" || a?.type === "sun"}>${r("editor.early_at")}</option>
            </select>
            ${a?.type === "before_end" ? v`<ds-stepper .value=${a.minutes ?? 0} .min=${0} .max=${600} .step=${15} unit="min" @value-changed=${(e) => n((n) => n.early_end[t.id] = {
			type: "before_end",
			minutes: e.detail
		})}></ds-stepper>` : b}
            ${a && a.type !== "before_end" ? v`<ds-edge .t=${r} .edge=${a} label=${r("editor.early_end")} @edge-changed=${(e) => n((n) => n.early_end[t.id] = Qr(e.detail))}></ds-edge>` : b}
          </div>`}
    </div>`;
	}
	previewBlock() {
		let { t: e, fmt: t } = this.ctx, n = this.previewMode === "today" ? this.preview.slice(0, 1) : this.previewMode === "tomorrow" ? this.preview.slice(1, 2) : this.preview, r = (e) => new Intl.DateTimeFormat(t.lang === "pseudo" ? "en" : t.lang, {
			weekday: "short",
			day: "numeric",
			month: "numeric",
			timeZone: "UTC"
		}).format(/* @__PURE__ */ new Date(`${e.date}T12:00:00Z`)), i = this.preview[0]?.commands ?? [], a = i.length ? e("editor.preview_sticky", {
			on: i.find((e) => e.state === "on") ? N(i.find((e) => e.state === "on")?.time ?? "", t) : "–",
			off: [...i].reverse().find((e) => e.state === "off") ? N([...i].reverse().find((e) => e.state === "off")?.time ?? "", t) : "–"
		}) : e("editor.preview_none"), o = [...new Set(this.previewIssues.filter((e) => e.severity === "error").map((e) => e.code))];
		return v`<details class="block pv" ?open=${this.open.has("preview")} @toggle=${(e) => this.toggleBlock("preview", e.currentTarget.open)}>
      <summary><span class="ic">${k("calendar")}</span><span class="grow block-summary"><b>${e("editor.preview")}</b><span class="small muted summary-text" title=${a}>${a}</span></span>${this.helpButton("preview", e("editor.preview"))}${k("chevronDown")}</summary>
      <div class="inner">${this.helpText("preview")}
        <div class="seg" role="group" aria-label=${e("editor.preview")}>
          ${[
			"today",
			"tomorrow",
			"week"
		].map((t) => v`<button class="btn chip" aria-pressed=${this.previewMode === t} @click=${() => this.previewMode = t}>${e(`editor.preview_${t}`)}</button>`)}
        </div>
        ${n.map((t) => v`<div>
          ${this.previewMode === "week" ? v`<b class="small">${r(t)}</b>` : b}
          ${this.previewRows(t.commands).length ? this.previewRows(t.commands) : v`<p class="small muted">${e("editor.preview_day_none")}</p>`}
          ${t.windows.filter((e) => e.skipped).map((t) => v`<p class="small tone-warn wrap">${e("editor.window_skipped", { reason: Xt(e, t.skipped ?? "") })}</p>`)}
        </div>`)}
        ${this.previewIssues.filter((e) => e.severity !== "error").map((t) => v`<p class="small tone-warn wrap">${Yt(e, t.code)}</p>`)}
      </div>
    </details>
    ${o.length ? v`<div class="preview-errors small tone-error wrap" role="status">${o.map((t) => v`<div>${Yt(e, t)}</div>`)}</div>` : b}`;
	}
	previewRows(e) {
		let { t, fmt: n } = this.ctx, r = [...e].sort((e, t) => e.time.localeCompare(t.time)), i = [];
		for (let e of r) {
			let t = i[i.length - 1];
			t && t.first.state === e.state && t.first.window === e.window && Date.parse(e.time) - Date.parse(t.last.time) <= 18e5 ? (t.items.push(e), t.last = e) : i.push({
				first: e,
				last: e,
				items: [e]
			});
		}
		return i.map((e) => {
			let r = [...new Set(e.items.map((e) => e.decor_name || e.entity_id))], i = r.length <= 2 ? r.join(", ") : t("editor.devices_n", { n: r.length }), a = e.first === e.last ? "" : ` – ${N(e.last.time, n)}`;
			return v`<div class="pvrow"><b class="tnum nb">${N(e.first.time, n)}</b><span class="wrap">${t(e.first.state === "on" ? "editor.pv_on" : "editor.pv_off", { what: i })}${a ? v` <span class="muted nb">${a}</span>` : b}</span></div>`;
		});
	}
	async resetNames(e) {
		let t = await this.ctx.run(this.ctx.api.namesReset({
			...Gr(this.groupId, e),
			dry_run: !0
		}));
		t && (this.namesDialog = {
			names: t.names,
			scope: e,
			busy: !1
		});
	}
	async confirmNames() {
		let e = this.namesDialog;
		if (!e) return;
		let t = this.beforeImmediate();
		if (this.namesDialog = {
			...e,
			busy: !0
		}, !await this.ctx.run(this.ctx.api.namesReset(Gr(this.groupId, e.scope)).then(() => !0), this.ctx.t("toast.names_reset"))) {
			this.namesDialog = {
				...e,
				busy: !1
			};
			return;
		}
		let n = new Set(e.names.map((e) => e.member_id));
		this.shadowRoot?.querySelector("#names")?.close(), this.moreOpen = !1, await this.syncSaved((e) => e.members.forEach((e) => {
			n.has(e.id) && (e.decor_name = "");
		}), t);
	}
	renderNames() {
		let { t: e } = this.ctx, t = this.namesDialog, n = this.view()?.config, r = (e) => e.decor_name || (this.ctx.hass.states[e.entity_id]?.attributes?.friendly_name ?? e.entity_id), i = n ? [
			{
				key: "group",
				label: e("names.scope_group")
			},
			...n.subgroups.length ? [{
				key: "main",
				label: e("names.scope_main")
			}] : [],
			...n.subgroups.map((t) => ({
				key: `subgroup:${t.id}`,
				label: e("names.scope_subgroup", { name: t.name || e("editor.subgroup_unnamed") })
			}))
		] : [], a = [...n?.members ?? []].sort((e, t) => e.order - t.order), o = t ? Kr(t.scope) : "";
		return v`<ds-sheet id="names" ?open=${!!t} heading=${e("editor.names_reset")} closeLabel=${e("common.close")} @sheet-closed=${() => this.namesDialog = null}>
      ${t ? v`<div class="stack" role="radiogroup" aria-label=${e("names.scope")}>
              <b>${e("names.scope")}</b>
              ${i.map((e) => v`<label class="cb"><input type="radio" name="names-scope" .checked=${o === e.key} @change=${() => void this.resetNames(qr(e.key))} /><span class="wrap">${e.label}</span></label>`)}
              <label class="cb"><input type="radio" name="names-scope" .checked=${t.scope.kind === "member"} @change=${() => a[0] && void this.resetNames({
			kind: "member",
			id: a[0].id
		})} /><span>${e("names.scope_member")}</span></label>
              ${t.scope.kind === "member" ? v`<label class="field"><span class="sr">${e("names.scope_member")}</span><select data-names-member @change=${(e) => void this.resetNames({
			kind: "member",
			id: e.target.value
		})}>
                    ${a.map((e) => v`<option value=${e.id} ?selected=${t.scope.kind === "member" && t.scope.id === e.id}>${r(e)}</option>`)}
                  </select></label>` : b}
            </div>
            <p data-names-count>${t.names.length ? e("editor.names_reset_text", { n: t.names.length }) : e("names.none")}</p>
            <ul>${t.names.map((e) => v`<li class="wrap">${e.decor_name} <span class="muted small nb">(${e.entity_id})</span></li>`)}</ul>
            <div slot="footer"><button class="btn" @click=${() => this.shadowRoot?.querySelector("#names")?.close()}>${e("common.cancel")}</button>
              <button class="btn danger" data-action="names-do" ?disabled=${!t.names.length || t.busy} @click=${() => void this.confirmNames()}>${e("editor.names_reset_do")}</button></div>` : b}
    </ds-sheet>`;
	}
	async showText() {
		let e = await this.ctx.run(this.ctx.api.groupText(this.groupId));
		e && (this.textDialog = typeof e == "string" ? e : e.text);
	}
	identityBlock(e, t) {
		let { t: n } = this.ctx, r = v`<div class="row" style="flex-wrap:wrap">
        <label class="field grow" style="min-width:200px">${n("editor.name")}<input type="text" .value=${t.name} @change=${(e) => this.mutate((t) => t.name = e.target.value)} /></label>
        <label class="field occasion" style="min-width:180px">${n("editor.occasion")}
          <select .value=${K(t.occasion)} @change=${(e) => this.mutate((t) => t.occasion = e.target.value)}>
            ${Gt.map((e) => v`<option value=${e} ?selected=${t.occasion === e}>${n(`occasion.${e}`)}</option>`)}
          </select></label>
      </div>`;
		if (this.needsSetup(e)) return r;
		let i = n(`occasion.${t.occasion}`);
		return v`<details class="block identity" ?open=${this.open.has("identity")} @toggle=${(e) => this.toggleBlock("identity", e.currentTarget.open)}>
      <summary>
        <span class="grow block-summary"><b>${n("editor.name")} · ${n("editor.occasion")}</b><span class="small muted summary-text" title=${i}>${i}</span></span>
        ${k("chevronDown")}
      </summary>
      <div class="inner">${r}</div>
    </details>`;
	}
	render() {
		let { t: e } = this.ctx, t = this.view(), n = this.draft;
		if (!t || !n) return v`<div class="page"><button class="btn" @click=${() => this.ctx.go({ view: "groups" })}>${k("back")}${e("common.back")}</button><p class="muted">${e("editor.not_found")}</p></div>`;
		let r = this.isDirty(), i = this.report?.errors ?? [], a = this.report?.affected ?? [];
		return v`<div class="page">
      <div class="top">
        <button class="icon-btn" aria-label=${e("common.back")} @click=${() => this.ctx.go({ view: "groups" })}>${k("back")}</button>
        <h1 class="grow wrap">${n.name || e("editor.unnamed")}</h1>
        <button class="icon-btn" aria-label=${e("group.more", { name: t.name })} @click=${() => this.moreOpen = !0}>${k("more")}</button>
      </div>
      <p class="muted small wrap">${e(`status.${t.status}`)} · ${e("group.count_on", {
			on: xn(t).on,
			total: t.members.length
		})}</p>
      ${this.remoteChanged ? v`<div class="banner">${k("alert")}<span class="grow wrap">${e("editor.remote_changed")}</span><button class="btn" @click=${() => this.discard()}>${e("editor.reload")}</button></div>` : b}
      ${this.identityBlock(t, n)}
      <div class="cols">
        <div class="preview">${this.previewBlock()}</div>
        <div class="blocks" data-tour="editor-blocks">
          ${this.devicesBlock(n)} ${this.whenBlock(n)} ${this.howBlock(n)} ${this.presenceBlock(n)} ${this.subgroupsBlock(n)}
        </div>
      </div>
      ${r ? v`<div class="savebar" role="region" aria-label=${e("editor.save_bar")}>
            <div class="msg small wrap" role="status">
              ${i.length ? v`<b class="tone-error">${e("editor.errors", { n: i.length })}</b><br />${[...new Set(i.map((t) => Yt(e, t.code)))].slice(0, 3).map((e) => v`<span class="tone-error">${e}</span><br />`)}` : a.length ? v`<b>${e("editor.impact", { n: a.length })}</b>` : v`<b>${e("editor.unsaved")}</b>`}
            </div>
            <button class="btn" ?disabled=${this.saving} @click=${() => this.discard()}>${e("editor.discard")}</button>
            <button class="btn primary" ?disabled=${this.saving || i.length > 0} @click=${() => void this.save()}>${e("editor.save")}</button>
          </div>` : b}
    </div>
    ${this.renderPicker(n)} ${this.renderMore(t)}
    ${this.renderEntityPicker()} ${this.renderNames()} ${this.renderTemplateAsk()}
    <ds-sheet id="text" ?open=${!!this.textDialog} heading=${e("editor.as_text")} closeLabel=${e("common.close")} @sheet-closed=${() => this.textDialog = ""}>
      <pre class="wrap" style="white-space:pre-wrap;margin:0;font:inherit">${this.textDialog}</pre>
    </ds-sheet>`;
	}
	async duplicate(e) {
		let t = await this.ctx.run(this.ctx.api.duplicate(e.id, this.ctx.t("group.copy_name", { name: e.name })), this.ctx.t("toast.duplicated"));
		t && this.ctx.go({
			view: "group",
			id: t.group_id
		});
	}
	async saveTemplate(e) {
		await this.ctx.run(this.ctx.api.saveTemplate(e.id, e.name), this.ctx.t("toast.template_saved"));
	}
	renderMore(e) {
		let { t } = this.ctx, n = (e) => () => {
			this.shadowRoot?.querySelector("#more")?.close(), setTimeout(e, 320);
		}, { on: r } = xn(e);
		return v`<ds-sheet id="more" ?open=${this.moreOpen} heading=${e.name} closeLabel=${t("common.close")} @sheet-closed=${() => this.moreOpen = !1}>
      <div class="stack">
        <button class="btn" @click=${n(() => void this.showText())}>${k("list")}${t("editor.as_text")}</button>
        <button class="btn" @click=${n(() => void this.resetNames({ kind: "group" }))}>${t("editor.names_reset")}</button>
        ${e.members.some((e) => e.override || e.temporary) ? v`<button class="btn" @click=${n(() => void this.ctx.run(this.ctx.api.commandClear({ group_id: e.id }), t("toast.cleared")))}>${k("hand", !0)}${t("editor.clear_all")}</button>` : b}
        <button class="btn" ?disabled=${this.isDirty()} @click=${n(() => void this.duplicate(e))}>${k("copy")}${t("group.duplicate")}</button>
        <button class="btn" ?disabled=${this.isDirty()} @click=${n(() => void this.saveTemplate(e))}>${k("list")}${t("group.save_template")}</button>
        <button class="btn" @click=${n(() => this.ctx.release({
			kind: "archive",
			groupId: e.id,
			name: e.name,
			devicesOn: r
		}))}>${k("archive")}${t("group.archive")}</button>
        <button class="btn danger" @click=${n(() => this.ctx.release({
			kind: "delete",
			groupId: e.id,
			name: e.name,
			devicesOn: r
		}))}>${k("delete")}${t("group.delete")}</button>
      </div>
    </ds-sheet>`;
	}
	renderPicker(e) {
		let { t } = this.ctx, n = this.replacing, r = n ? n.decor_name || (this.ctx.hass.states[n.entity_id]?.attributes?.friendly_name ?? n.entity_id) : "";
		return v`<ds-device-picker .ctx=${this.ctx} ?open=${this.pickerOpen} mode=${n ? "replace" : "add"} groupId=${this.groupId} replacing=${n?.entity_id ?? ""}
      .have=${new Set(e.members.map((e) => e.entity_id))} heading=${n ? t("replace.title", { name: r }) : t("editor.add_devices")}
      @picker-closed=${() => {
			this.pickerOpen = !1, this.replacing = null;
		}} @device-picked=${(e) => this.onPick(e)}></ds-device-picker>`;
	}
};
D([E()], J.prototype, "draft", void 0), D([E()], J.prototype, "base", void 0), D([E()], J.prototype, "baseRevision", void 0), D([E()], J.prototype, "open", void 0), D([E()], J.prototype, "advanced", void 0), D([E()], J.prototype, "helpOpen", void 0), D([E()], J.prototype, "undoWindows", void 0), D([E()], J.prototype, "templateAsk", void 0), D([E()], J.prototype, "preview", void 0), D([E()], J.prototype, "previewIssues", void 0), D([E()], J.prototype, "previewMode", void 0), D([E()], J.prototype, "report", void 0), D([E()], J.prototype, "saving", void 0), D([E()], J.prototype, "pickerOpen", void 0), D([E()], J.prototype, "replacing", void 0), D([E()], J.prototype, "moreOpen", void 0), D([E()], J.prototype, "namesDialog", void 0), D([E()], J.prototype, "textDialog", void 0), D([E()], J.prototype, "remoteChanged", void 0), D([E()], J.prototype, "openSubs", void 0), D([E()], J.prototype, "entityPick", void 0), J = D([w("ds-group-editor")], J);
function Qr(e) {
	return e.type === "sun" ? {
		type: "sun",
		event: e.event ?? "sunset",
		offset_min: e.offset_min ?? 0
	} : {
		type: "time",
		time: e.time ?? "22:00"
	};
}
function $r(e) {
	let t = new Intl.DateTimeFormat(e === "pseudo" ? "en" : e, {
		weekday: "short",
		timeZone: "UTC"
	});
	return Array.from({ length: 7 }, (e, n) => t.format(new Date(Date.UTC(2026, 0, 5 + n))));
}
// src/components/group-parts.ts
function ei(e, t, n, r = b) {
	return v`<div class="occ" data-occasion=${t}>
    <span class="ic">${k(Wt[t] ?? "bulb")}</span>
    <div class="grow">
      <h2 class="wrap">${e(`occasion.${t}`)}</h2>
      <span class="small muted">${e("groups.count", { n })}</span>
    </div>
    ${r}
  </div>`;
}
function ti(e) {
	return v`<label class="group-switch" data-tour=${e.kind}>
    <span class="switch"><input type="checkbox" role="switch" .checked=${K(e.on)} ?disabled=${e.disabled ?? !1} aria-label=${e.label}
      @change=${(t) => e.change(t.target)} /></span>
    <span class="wrap">${e.text}</span>
  </label>`;
}
// src/components/ds-groups.ts
var Y = class extends O {
	constructor(...e) {
		super(...e), this.restoreTarget = null, this.restoreAuto = !0, this.moves = /* @__PURE__ */ new Set(), this.missingActions = {}, this.replacingMissing = null, this.restoring = !1, this.seenState = null, this.openAfterRestore = null;
	}
	static {
		this.styles = [A, c`
      :host {
        display: block;
      }
      .page {
        display: flex;
        flex-direction: column;
        gap: 12px;
        padding: 16px;
        max-width: 960px;
        margin: 0 auto;
      }
      .season {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        margin-inline-start: auto;
      }
      .season .btn {
        padding: 4px 12px;
      }
      .group-head {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 10px 16px;
      }
      button.group-main {
        flex: 1 1 10rem;
        min-width: 0;
        min-height: 48px;
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: 4px;
        padding: 6px 0;
        border: 0;
        border-radius: 9px;
        background: transparent;
        text-align: start;
      }
      .group-accent {
        font-weight: 700;
        font-size: 1.0625rem;
      }
      .group-title {
        display: flex;
        align-items: center;
        gap: 4px;
        max-width: 100%;
        margin-bottom: 4px;
      }
      /* Feste Breite: Der Schalter springt nicht, wenn die Beschriftung von „an“ auf „aus“ wechselt */
      .group-switch {
        min-width: 5rem;
      }
      .create-group {
        align-self: flex-start;
      }
      details.archive summary {
        list-style: none;
        display: flex;
        align-items: center;
        gap: 12px;
        min-height: 56px;
        padding: 0 16px;
        cursor: pointer;
        font-weight: 700;
      }
      details.archive summary::-webkit-details-marker {
        display: none;
      }
      .arch {
        padding: 10px 16px;
        border-top: 1px solid var(--ds-line);
        display: flex;
        gap: 12px;
        align-items: center;
        flex-wrap: wrap;
      }
    `];
	}
	seasonActions(e, t) {
		let { t: n } = this.ctx;
		return v`<div class="season" data-tour="season">
      ${["end", "start"].filter((e) => t.some((t) => t.automation.enabled === (e === "end"))).map((t) => v`<button class="btn" data-action="season-${t}" aria-haspopup="dialog" @click=${() => this.ctx.seasonDialog(t, e)}>${n(`season.${t}`)}</button>`)}
    </div>`;
	}
	groupBlock(e) {
		let { t, fmt: n, state: r } = this.ctx, i = xn(e), a = Cn(e.automation, r.now), o = e.automation.enabled && !a ? e.automation.paused_until : null;
		return v`<section class="card" aria-label=${e.name} data-group=${e.id}>
      <div class="group-head">
        <button class="group-main" @click=${() => this.ctx.go({
			view: "group",
			id: e.id
		})} aria-label=${t("group.open", { name: e.name })}>
          <span class="group-title"><span class="group-accent wrap">${e.name}</span>${k(At, !0)}</span>
          <span class="status tone-${gr[e.status]} wrap"
            >${t(`status.${e.status}`)}${i.total ? v`\u00a0· <span class="nb">${t("group.count_on", {
			on: i.on,
			total: i.total
		})}</span>` : b}${i.unreachable ? v`\u00a0· <span class="unreachable">${t("group.unreachable", { n: i.unreachable })}</span>` : b}</span
          >
          ${o ? v`<span class="small muted wrap">${t("reason.not_controlled.paused_until", { until: `${P(o, n)}\u00a0${N(o, n)}` })}</span>` : b}
        </button>
        ${ti({
			kind: "automation",
			label: t("group.automation_of", { name: e.name }),
			text: v`${t("group.automation")} <b>${t(a ? "group.automation_on" : o ? "group.automation_paused" : "group.automation_off")}</b>`,
			on: a,
			change: (t) => void this.setAutomation(e.id, t.checked)
		})}
      </div>
    </section>`;
	}
	async setAutomation(e, t) {
		await this.ctx.run(this.ctx.api.commandAutomation(e, t)), this.requestUpdate();
	}
	archived() {
		return Object.values(this.ctx.state.archived);
	}
	async restore(e) {
		let t = await this.ctx.run(this.ctx.api.restore(e.id, !0));
		t !== void 0 && (this.moves = /* @__PURE__ */ new Set(), this.missingActions = {}, this.restoreAuto = !0, this.restoreTarget = {
			a: e,
			check: Bn(t)
		});
	}
	willUpdate(e) {
		if (e.has("ctx") && this.ctx?.state !== this.seenState) {
			let e = this.seenState === null;
			this.seenState = this.ctx?.state, !e && this.restoreTarget && !this.restoring && (clearTimeout(this.recheckTimer), this.recheckTimer = setTimeout(() => void this.recheck(), 300));
		}
	}
	disconnectedCallback() {
		clearTimeout(this.recheckTimer), super.disconnectedCallback();
	}
	async recheck() {
		let e = this.restoreTarget;
		if (!e) return;
		let t = this.ctx.state.archived[e.a.id];
		if (!t) return;
		let n = await this.ctx.api.restore(t.id, !0).catch(() => void 0);
		if (n === void 0 || this.restoreTarget?.a.id !== t.id) return;
		let r = Bn(n), i = new Set(r.conflicts.map(zn));
		this.moves = new Set([...this.moves].filter((e) => i.has(e))), this.restoreTarget = {
			a: t,
			check: r
		};
	}
	deviceName(e, t) {
		return t || (this.ctx.hass.states[e]?.attributes?.friendly_name ?? e);
	}
	render() {
		let { t: e, state: t, fmt: n } = this.ctx, r = hn(t), i = this.archived(), a = Object.keys(t.groups).length;
		return v`<div class="page">
      <div>
        <h1>${e("nav.groups")}</h1>
        <p class="muted small">${e("groups.subtitle", {
			groups: a,
			occasions: r.length
		})}</p>
      </div>
      ${q(r, (e) => e.occasion, (t) => v`${ei(e, t.occasion, t.groups.length, this.seasonActions(t.occasion, t.groups))}${q(t.groups, (e) => e.id, (e) => this.groupBlock(e))}`)}
      ${r.length ? b : v`<div class="card" style="padding:24px"><p class="muted">${e("overview.empty_text")}</p></div>`}
      <button class="btn primary create-group" @click=${() => this.ctx.openSheet("create")}>${k("plus")}${e("groups.new")}</button>
      <details class="card archive" data-tour="archive">
        <summary>${k("archive")}<span class="grow">${e("archive.title", { n: i.length })}</span>${k("chevronDown")}</summary>
        ${i.length ? i.map((t) => v`<div class="arch">
                <div class="grow"><b class="wrap">${t.name}</b>
                  <div class="small muted wrap">${e(`occasion.${t.occasion}`)}${t.archived_at ? v` · ${e("archive.since", { date: P(t.archived_at, n) })}` : b} · ${e("archive.devices", { n: t.members.length })}</div></div>
                <button class="btn" @click=${() => void this.restore(t)}>${k("restore")}${e("archive.restore")}</button>
                <button class="btn danger" @click=${() => this.ctx.release({
			kind: "delete",
			groupId: t.id,
			name: t.name,
			devicesOn: 0
		})}>${k("delete")}${e("group.delete")}</button>
              </div>`) : v`<p class="arch muted small">${e("archive.empty")}</p>`}
      </details>
    </div>
    ${this.renderRestore()}`;
	}
	renderRestore() {
		let { t: e } = this.ctx, t = this.restoreTarget, n = t ? Vn(t.a, t.check, this.moves, this.missingActions, this.ctx.state.groups) : null;
		return v`<ds-sheet id="restore" ?open=${!!t} full heading=${e("archive.restore_title", { name: t?.a.name ?? "" })} closeLabel=${e("common.close")} @sheet-closed=${(e) => {
			e.target === e.currentTarget && this.restoreClosed();
		}}>
      ${t && n ? v`<div class="stack">
            ${t.check.conflicts.length ? this.renderConflicts(t.a, t.check.conflicts) : b}
            ${t.check.missing.length ? this.renderMissing(t.a, t.check.missing) : b}
            <label class="cb"><input type="checkbox" .checked=${this.restoreAuto} @change=${(e) => this.restoreAuto = e.target.checked} /><span>${e("archive.auto_on")}</span></label>
            ${this.restoreAuto ? this.renderWouldSwitch(t.a, t.check) : v`<p class="small muted wrap">${e("archive.preview_off")}</p>`}
            <p class="small muted wrap">${e("archive.restore_note")}</p>
          </div>
          <div slot="footer">
            ${n.open.length ? v`<span class="small tone-error wrap" style="flex:1 1 12rem;align-self:center">${e("archive.blocked_note", { n: n.open.length })}</span>` : b}
            <button class="btn primary" data-action="do-restore" ?disabled=${n.open.length > 0 || this.restoring} @click=${() => void this.doRestore(t.a)}>${e("archive.restore")}</button>
          </div>` : b}
    </ds-sheet>
    <ds-device-picker .ctx=${this.ctx} ?open=${!!this.replacingMissing} mode="replace" groupId=${t?.a.id ?? ""} replacing=${this.replacingMissing?.entity ?? ""}
      .have=${new Set(t?.a.members.map((e) => e.entity_id) ?? [])} heading=${e("replace.title", { name: this.replacingMissing ? this.deviceName(this.replacingMissing.entity) : "" })}
      @picker-closed=${() => this.replacingMissing = null}
      @device-picked=${(e) => this.pickReplacement(e)}></ds-device-picker>`;
	}
	renderConflicts(e, t) {
		let { t: n } = this.ctx;
		return v`<div class="banner error" style="flex-direction:column;align-items:stretch" data-restore="conflicts">
      <b class="wrap">${n("archive.conflicts_title", { n: t.length })}</b>
      ${t.map((t) => {
			let r = e.members.find((e) => e.id === t.member_id), i = Hn(t, this.ctx.state.groups), a = this.moves.has(zn(t));
			return v`<div class="stack" style="gap:6px;padding-top:8px;border-top:1px solid var(--ds-line)" data-conflict=${t.entity_id}>
          <span class="wrap">${n("archive.conflict_in", {
				device: this.deviceName(t.entity_id, r?.decor_name),
				group: t.group_name
			})}${t.other_entity_id === t.entity_id ? b : v` <span class="small">${n("archive.conflict_via", { device: this.deviceName(t.other_entity_id) })}</span>`}</span>
          ${a ? v`<div class="row" style="flex-wrap:wrap"><span class="small grow wrap">${n("archive.move_marked")}</span><button class="btn" @click=${() => this.toggleMove(t, !1)}>${n("common.undo")}</button></div>` : v`<div class="seg">
                <button class="btn" data-action="remove-there" ?disabled=${!i} @click=${() => i && this.ctx.release({
				kind: "remove-member",
				groupId: t.group_id,
				memberId: i.id,
				name: i.name,
				devicesOn: +!!i.on
			})}>${n("archive.remove_there")}</button>
                <button class="btn" data-action="move-here" ?disabled=${!i} @click=${() => this.toggleMove(t, !0)}>${n("archive.move_here")}</button>
              </div>`}
        </div>`;
		})}
    </div>`;
	}
	toggleMove(e, t) {
		let n = new Set(this.moves);
		t ? n.add(zn(e)) : n.delete(zn(e)), this.moves = n;
	}
	renderMissing(e, t) {
		let { t: n } = this.ctx;
		return v`<div class="banner" style="flex-direction:column;align-items:stretch" data-restore="missing">
      <b class="wrap">${n("archive.missing_title", { n: t.length })}</b>
      ${t.map((t) => {
			let r = e.members.find((e) => e.entity_id === t);
			if (!r) return b;
			let i = this.missingActions[r.id] ?? { kind: "keep" }, a = (e) => {
				this.missingActions = {
					...this.missingActions,
					[r.id]: e
				};
			};
			return v`<div class="stack" style="gap:6px;padding-top:8px;border-top:1px solid var(--ds-line)" data-missing=${t}>
          <span class="wrap"><b>${r.decor_name || t}</b>${r.decor_name ? v` <span class="small nb">${t}</span>` : b}</span>
          <div class="seg" role="group" aria-label=${n("archive.missing_title", { n: 1 })}>
            <button class="btn chip" aria-pressed=${i.kind === "keep"} @click=${() => a({ kind: "keep" })}>${n("archive.keep")}</button>
            <button class="btn chip" data-action="missing-remove" aria-pressed=${i.kind === "remove"} @click=${() => a({ kind: "remove" })}>${n("archive.remove")}</button>
            <button class="btn chip" data-action="missing-replace" aria-pressed=${i.kind === "replace"} @click=${() => this.replacingMissing = {
				memberId: r.id,
				entity: t
			}}>${n("replace.btn")}</button>
          </div>
          <span class="small wrap">${i.kind === "remove" ? n("archive.will_remove") : i.kind === "replace" ? n("archive.will_replace", { name: i.name }) : n("archive.will_keep")}</span>
        </div>`;
		})}
    </div>`;
	}
	pickReplacement(e) {
		let t = this.replacingMissing;
		if (!t) return;
		let n = e.detail.result;
		this.missingActions = {
			...this.missingActions,
			[t.memberId]: {
				kind: "replace",
				entity_id: n.entity_id,
				name: n.name ?? n.entity_id
			}
		}, e.target.close();
	}
	renderWouldSwitch(e, t) {
		let { t: n } = this.ctx, r = t.would_switch;
		if (!r.length) return v`<p class="small muted wrap" data-restore="preview">${n("archive.preview_none")}</p>`;
		let i = (t) => this.deviceName(t, e.members.find((e) => e.entity_id === t)?.decor_name), a = r.map((e) => `${i(e.entity_id)} ${e.state === "on" ? n("settings.state_on") : n("settings.state_off")}`).join(", ");
		return v`<p class="wrap" data-restore="preview"><b>${n("archive.preview_title")}</b> ${a}</p>`;
	}
	restoreClosed() {
		this.restoreTarget = null, this.restoring = !1;
		let e = this.openAfterRestore;
		this.openAfterRestore = null, e && this.ctx.go({
			view: "group",
			id: e
		});
	}
	async doRestore(e) {
		let t = this.restoreTarget;
		if (!t) return;
		let { api: n, t: r } = this.ctx, i = Vn(e, t.check, this.moves, this.missingActions, this.ctx.state.groups);
		if (i.open.length) return;
		this.restoring = !0;
		let a = !1;
		for (let t of i.steps) {
			let r;
			if (r = t.kind === "replace_here" ? n.memberReplace(t.group_id, t.member_id ?? "", t.entity_id ?? "") : n.restore(e.id, !1, this.restoreAuto, t.move ?? [], t.drop ?? []), !await this.ctx.run(r.then(() => !0))) {
				if (this.restoring = !1, !a) return void this.recheck();
				break;
			}
			t.kind === "restore" && (a = !0);
		}
		this.ctx.toast(r("toast.restored")), this.openAfterRestore = e.id, this.shadowRoot?.querySelector("#restore")?.close();
	}
};
D([E()], Y.prototype, "restoreTarget", void 0), D([E()], Y.prototype, "restoreAuto", void 0), D([E()], Y.prototype, "moves", void 0), D([E()], Y.prototype, "missingActions", void 0), D([E()], Y.prototype, "replacingMissing", void 0), D([E()], Y.prototype, "restoring", void 0), Y = D([w("ds-groups")], Y);
// src/components/ds-history.ts
var X = class extends O {
	constructor(...e) {
		super(...e), this.entries = [], this.onlyDev = !1, this.groupId = "", this.configOnly = !1, this.loaded = !1, this.filterOpen = !1, this.seenState = null, this.seq = 0;
	}
	static {
		this.styles = [A, c`
      :host {
        display: block;
      }
      .page {
        display: flex;
        flex-direction: column;
        gap: 12px;
        padding: 16px;
        max-width: 760px;
        margin: 0 auto;
      }
      ul {
        list-style: none;
        margin: 0;
        padding: 0;
      }
      li.entry {
        display: grid;
        grid-template-columns: 3.4rem 1fr;
        gap: 10px;
        padding: 10px 14px;
        border-top: 1px solid var(--ds-line);
      }
      li.entry:first-child {
        border-top: 0;
      }
      .dev {
        color: var(--ds-warn);
      }
      .hand {
        color: var(--ds-accent);
      }
      :is(.dev, .hand) b {
        color: var(--ds-text);
      }
      .daylabel {
        font-weight: 700;
        padding: 10px 14px;
        background: var(--ds-surface);
        border-radius: var(--ds-radius) var(--ds-radius) 0 0;
      }
    `];
	}
	disconnectedCallback() {
		clearTimeout(this.liveTimer), super.disconnectedCallback();
	}
	willUpdate(e) {
		if (e.has("ctx") && this.ctx?.state !== this.seenState) {
			let e = this.seenState === null;
			this.seenState = this.ctx?.state, !e && this.loaded && (clearTimeout(this.liveTimer), this.liveTimer = setTimeout(() => void this.load(), 800));
		}
	}
	firstUpdated() {
		this.load();
	}
	async load() {
		let e = ++this.seq, t = await this.ctx.run(this.ctx.api.history({
			days: this.ctx.state.settings.history_days,
			limit: 500,
			only_deviations: this.onlyDev || void 0,
			config_only: this.configOnly || void 0,
			group_id: this.groupId || void 0
		}));
		e === this.seq && (t && (this.entries = t.entries), this.loaded = !0);
	}
	name(e) {
		let t = this.ctx.state.groups[e.group_id];
		if (!t) return "";
		let n = t.members.find((t) => t.id === e.member_id);
		return n ? n.decor_name || n.name || n.entity_id : t.name;
	}
	renderFilter() {
		let { t: e, state: t } = this.ctx;
		return v`<ds-sheet id="filter" ?open=${this.filterOpen} heading=${e("history.filter")} closeLabel=${e("common.close")} @sheet-closed=${() => this.filterOpen = !1}>
      ${this.filterOpen ? v`<div class="stack">
            <label class="cb"><input type="checkbox" .checked=${K(this.onlyDev)} @change=${(e) => {
			this.onlyDev = e.target.checked, this.onlyDev && (this.configOnly = !1), this.load();
		}} /><span>${e("history.only_deviations")}</span></label>
            <label class="cb"><input type="checkbox" .checked=${K(this.configOnly)} @change=${(e) => {
			this.configOnly = e.target.checked, this.configOnly && (this.onlyDev = !1), this.load();
		}} /><span>${e("history.config_only")}</span></label>
            <label class="field">
              ${e("history.group")}
              <select @change=${(e) => {
			this.groupId = e.target.value, this.load();
		}}>
                <option value="">${e("history.all_groups")}</option>
                ${t.group_order.map((e) => v`<option value=${e} ?selected=${this.groupId === e}>${t.groups[e]?.name}</option>`)}
              </select>
            </label>
          </div>` : b}
    </ds-sheet>`;
	}
	render() {
		let { t: e, fmt: t, state: n } = this.ctx, r = this.entries.filter((e) => this.configOnly ? e.kind === "config" : e.kind !== "config"), i = [];
		for (let e of r) {
			let n = F(e.time, t), r = i[i.length - 1];
			r?.day === n ? r.items.push(e) : i.push({
				day: n,
				items: [e]
			});
		}
		let a = [
			n.groups[this.groupId]?.name,
			this.onlyDev && e("history.only_deviations"),
			this.configOnly && e("history.config_only")
		].filter(Boolean).join(" · ");
		return v`<div class="page">
      <div>
        <div class="page-head">
          <h1>${e("nav.history")}</h1>
          <button class="btn" data-action="filter" aria-haspopup="dialog" @click=${() => this.filterOpen = !0}>${k("filter", !0)}${e("history.filter")}</button>
        </div>
        ${a ? v`<p class="small muted wrap">${a}</p>` : b}
      </div>
      ${i.map((n) => v`<section class="card">
          <div class="daylabel">${en(`${n.day}T12:00:00Z`, {
			...t,
			tz: "UTC"
		})}</div>
          <ul>
            ${n.items.map((n) => v`<li class="entry">
                <time class="tnum"><b>${Rn(n, t)}</b></time>
                <div class="wrap ${jn(n.kind)}">
                  <b>${this.name(n)}</b>${this.name(n) ? v`<br />` : b}${Fn(n, e)}
                </div>
              </li>`)}
          </ul>
        </section>`)}
      ${this.loaded && !i.length ? v`<p class="muted">${e("history.empty")}</p>` : b}
    </div>
    ${this.renderFilter()}`;
	}
};
D([E()], X.prototype, "entries", void 0), D([E()], X.prototype, "onlyDev", void 0), D([E()], X.prototype, "groupId", void 0), D([E()], X.prototype, "configOnly", void 0), D([E()], X.prototype, "loaded", void 0), D([E()], X.prototype, "filterOpen", void 0), X = D([w("ds-history")], X);
// node_modules/lit-html/directives/keyed.js
var ni = br(class extends xr {
	constructor() {
		super(...arguments), this.key = b;
	}
	render(e, t) {
		return this.key = e, t;
	}
	update(e, [t, n]) {
		return t !== this.key && (kr(e), this.key = t), n;
	}
}), ri = class extends O {
	constructor(...e) {
		super(...e), this.expanded = !1;
	}
	static {
		this.styles = [A, c`
      :host {
        display: block;
      }
      button.head {
        all: unset;
        box-sizing: border-box;
        width: 100%;
        min-height: 48px;
        display: flex;
        align-items: flex-start;
        gap: 8px;
        padding: 16px 0 12px 16px;
        cursor: pointer;
      }
      button.head:focus-visible {
        outline: 2px solid var(--ds-accent);
        outline-offset: -2px;
        border-radius: var(--ds-radius);
      }
      .main {
        gap: 4px;
        flex: 1 1 auto;
        min-width: 0;
        display: flex;
        flex-direction: column;
        justify-content: center;
      }
      .chev {
        display: grid;
        margin-top: 6px; /* auf der Mittelachse des 36 px hohen Schalters daneben */
        transition: transform 0.15s;
      }
      [aria-expanded="true"] .chev {
        transform: rotate(180deg);
      }
      @media (prefers-reduced-motion: reduce) {
        .chev {
          transition: none;
        }
      }
      .name {
        margin-bottom: 4px;
        font-weight: 700;
        font-size: 1.0625rem;
      }
    `];
	}
	status() {
		let { t: e } = this.ctx;
		return e(`status.${this.group.status}`);
	}
	render() {
		let { t: e, fmt: t, today: n } = this.ctx, r = this.group, i = xn(r), a = gr[r.status], o = r.next_switch ? nn(r.next_switch, n, t) : null, s = o ? e("group.next", { when: o.date ? `${o.date}\u00a0${o.time}` : o.time }) : e("group.next_none");
		return v`<button class="head" aria-expanded=${this.expanded} @click=${() => this.dispatchEvent(new CustomEvent("group-toggle"))}>
      <span class="main">
        <span class="name group-accent wrap">${r.name}</span>
        <span class="status tone-${a} wrap" data-tour="statusline"
          >${this.status()}${i.total ? v`\u00a0· <span class="nb">${e("group.count_on", {
			on: i.on,
			total: i.total
		})}</span>` : b}${i.unreachable ? v`\u00a0· <span class="unreachable">${e("group.unreachable", { n: i.unreachable })}</span>` : b}</span
        >
        <span class="small muted wrap">${s}</span>
      </span>
      <span class="chev muted" aria-hidden="true">${k("chevronDown")}</span>
    </button>`;
	}
};
D([T({ attribute: !1 })], ri.prototype, "group", void 0), D([T({ type: Boolean })], ri.prototype, "expanded", void 0), ri = D([w("ds-group-head")], ri);
// src/components/ds-overview.ts
var ii = 15e3, Z = class extends O {
	constructor(...e) {
		super(...e), this.offset = 0, this.onlyNoteworthy = !1, this.dayOpen = !1, this.timed = null, this.history = [], this.plans = /* @__PURE__ */ new Map(), this.expanded = /* @__PURE__ */ new Set(), this.switching = /* @__PURE__ */ new Map(), this.waits = /* @__PURE__ */ new Map(), this.loadedFor = "";
	}
	static {
		this.styles = [A, c`
      :host {
        display: block;
      }
      .page {
        display: flex;
        flex-direction: column;
        gap: 12px;
        padding: 16px;
        max-width: 960px;
        margin: 0 auto;
      }
      .notice-btn {
        width: 100%;
        text-align: start;
        border: 0;
        min-height: 48px;
      }
      .notice-btn .txt {
        flex: 1 1 auto;
        min-width: 0;
      }
      .legend {
        display: flex;
        flex-wrap: wrap;
        gap: 4px 14px;
        font-size: 0.75rem;
        color: var(--ds-text2);
      }
      .legend i {
        display: inline-block;
        width: 22px;
        height: 10px;
        border-radius: 4px;
        margin-inline-end: 6px;
        vertical-align: middle;
      }
      .legend .s {
        border: 1.5px solid var(--ds-light-line);
        background: var(--ds-light-soft);
      }
      /* Schalter und Gruppenname beginnen auf gleicher Höhe, egal wie viele Zeilen darunter stehen */
      .group-row {
        display: flex;
        align-items: flex-start;
        gap: 12px;
        padding-inline-end: 16px;
      }
      .group-row .group-switch {
        margin-block: 16px 12px;
      }
      /* So breit wie das längste Wort: Der Schalter schließt mit der Zeitleiste ab, der Name bekommt den Rest.
         Nur auf Deutsch, in den anderen Sprachen bräuchte die Beschriftung dadurch mehr Zeilen. */
      .group-row .group-switch:lang(de) {
        width: min-content;
      }
      .group-row ds-group-head {
        flex: 1 1 auto;
        min-width: 0;
      }
      .control {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 4px 10px;
        margin: 0 16px 12px;
        padding: 8px 12px;
        border-radius: var(--ds-radius-in);
        font-size: 0.875rem;
        background: var(--ds-surface);
      }
      /* Von Hand geschaltet: Farbe der Bedienung */
      :is(.control.temp, .part-note) {
        background: var(--ds-accent-soft);
      }
      .control > svg {
        color: var(--ds-text2);
      }
      .control.temp > svg {
        color: var(--ds-accent);
      }
      .control > span {
        flex: 1 1 12rem;
        min-width: 0;
      }
      .control .btn {
        margin-inline-start: auto;
      }
      /* Die Zeile ist als Tippziel hoch genug, zugeklappt braucht sie keinen Rand darunter */
      .notes { border-top: 1px solid var(--ds-line); margin-bottom: -16px; }
      .notes[open] { padding-bottom: 8px; }
      .notes summary {
        cursor: pointer;
        padding: 13px 0;
        min-height: 48px;
        font-weight: 600;
      }
      .notes .notice-btn { margin-bottom: 8px; }
      .parts {
        display: flex;
        flex-direction: column;
        gap: 12px;
        margin: 0 16px 12px;
      }
      .part {
        border: 1px solid var(--ds-line);
        border-inline-start: 4px solid var(--ds-outline);
        border-radius: var(--ds-radius-in);
        overflow: hidden;
      }
      .part-head {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 10px 12px;
        background: var(--ds-surface);
      }
      .part-note {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 4px 10px;
        padding: 8px 12px;
      }
      .part-note span {
        flex: 1 1 8rem;
      }
      .part .devices {
        padding-inline: 12px;
        border-bottom: 0;
      }
      .devices {
        list-style: none;
        margin: 0;
        padding: 0;
        border-block: 1px solid var(--ds-line);
      }
      .devices li + li {
        border-top: 1px solid var(--ds-line);
      }
      .devices label {
        display: flex;
        align-items: center;
        gap: 12px;
        box-sizing: border-box;
        min-height: 56px;
        padding-block: 8px;
        cursor: pointer;
      }
      .devices label.off {
        cursor: default;
      }
      :is(.devices, .part-head) .txt {
        display: flex;
        flex-direction: column;
      }
      .no-devices {
        padding: 0 16px 12px;
      }
      .group-content {
        display: flex;
        flex-direction: column;
        gap: 8px;
        padding: 0 16px 16px;
      }
      /* Das SVG hat über dem Balken 7 px Luft für die Jetzt-Linie */
      .group-content ds-timebar {
        pointer-events: none; /* ragt in die Kopfzeile */
        margin-top: -8px;
      }
      .empty {
        padding: 32px 16px;
        text-align: center;
      }
    `];
	}
	connectedCallback() {
		super.connectedCallback(), this.hasUpdated && this.loadHistory(), this.timer = setInterval(() => void this.loadHistory(), 6e4);
	}
	disconnectedCallback() {
		clearInterval(this.timer);
		for (let e of this.waits.keys()) this.settle(e);
		super.disconnectedCallback();
	}
	willUpdate(e) {
		if (e.has("timed") && this.timedObsolete() && (this.timed = null), e.has("ctx") && this.ctx) {
			let { state: e, fmt: t, today: n } = this.ctx, r = JSON.stringify([
				n,
				t.tz,
				e.revision,
				Object.values(e.groups).map((e) => [e.id, e.revision])
			]);
			r !== this.loadedFor && (this.loadedFor = r, this.plans = /* @__PURE__ */ new Map());
			for (let [e, t] of this.switching) (this.waits.get(e)?.devices !== this.scopeDevices(e) || this.reported(e, t)) && this.settle(e);
		}
	}
	scopeKey(e, t) {
		return t === null ? e.id : `${e.id}/${t}`;
	}
	scopeOf(e) {
		let t = e.indexOf("/"), n = this.ctx.state.groups[t < 0 ? e : e.slice(0, t)];
		return n ? {
			g: n,
			part: t < 0 ? null : e.slice(t + 1)
		} : null;
	}
	reported(e, t) {
		let n = this.scopeOf(e), r = this.scopeMembers(e);
		return n && r.every((e) => !_n(n.g, e.subgroup_id)) ? Sn(n.g, n.part) === t : r.every((e) => !e.exists || L(e) || e.state === (t ? "on" : "off"));
	}
	scopeMembers(e) {
		let { groups: t } = this.ctx.state, n = this.scopeOf(e);
		return n ? n.part === null ? n.g.members : n.g.members.filter((e) => e.subgroup_id === n.part) : Object.values(t).flatMap((e) => e.members).filter((t) => t.entity_id === e);
	}
	scopeDevices(e) {
		return this.scopeMembers(e).map((e) => e.entity_id).sort().join();
	}
	toggleGroup(e) {
		let t = new Set(this.expanded);
		t.delete(e) || t.add(e), this.expanded = t;
	}
	settle(e) {
		clearTimeout(this.waits.get(e)?.timer), this.waits.delete(e);
		let t = new Map(this.switching);
		t.delete(e), this.switching = t;
	}
	async send(e, t, n, r) {
		clearTimeout(this.waits.get(e)?.timer);
		let i = { devices: this.scopeDevices(e) };
		this.waits.set(e, i), this.switching = new Map(this.switching).set(e, t);
		let a = await this.ctx.run(n, r);
		return this.waits.get(e) === i && (a === void 0 ? this.settle(e) : i.timer = setTimeout(() => this.settle(e), ii)), a !== void 0;
	}
	switchScope(e, t, n) {
		let r = n.checked, { api: i, t: a } = this.ctx;
		_n(e, t) ? this.send(this.scopeKey(e, t), r, i.commandSwitch({
			...this.scope(e.id, t),
			state: r
		}), a(r ? "toast.switched_on" : "toast.switched_off")) : (n.checked = !r, this.timed = {
			id: e.id,
			part: t,
			on: r,
			devices: this.scopeDevices(this.scopeKey(e, t))
		});
	}
	scope(e, t) {
		return {
			group_id: e,
			...t === null ? {} : { subgroup_id: t }
		};
	}
	async confirmTimed(e) {
		let { api: t, t: n } = this.ctx, { state: r, params: i, done: a } = e.detail, o = this.timed && this.ctx.state.groups[this.timed.id];
		if (!this.timed || !o || this.timedObsolete()) return a(!1);
		let { part: s } = this.timed;
		a(await this.send(this.scopeKey(o, s), r, t.commandTemporary({
			...this.scope(o.id, s),
			state: r,
			...i
		}), n("toast.temporary")));
	}
	timedObsolete() {
		if (!this.timed) return !1;
		let { id: e, part: t, devices: n } = this.timed, r = this.ctx.state.groups[e];
		return !r || _n(r, t) || this.scopeDevices(this.scopeKey(r, t)) !== n;
	}
	firstUpdated() {
		this.loadHistory();
	}
	async loadHistory() {
		let e = await this.ctx.run(this.ctx.api.history({
			days: 8,
			limit: 1e3
		}));
		e && (this.history = e.entries);
	}
	dayKey() {
		return tn(this.ctx.today, this.offset);
	}
	planKey(e, t) {
		return JSON.stringify([e, t]);
	}
	async loadPlan(e, t) {
		let n = this.planKey(e.id, t), r = this.loadedFor;
		this.plans = new Map(this.plans).set(n, "loading");
		let { api: i, run: a, fmt: o } = this.ctx, s = await a(i.preview({
			group_id: e.id,
			...an(t)
		}));
		r === this.loadedFor && (this.plans = new Map(this.plans).set(n, s ? on(s.days, t, o) : "error"));
	}
	updated() {
		this.timedObsolete() && this.shadowRoot?.querySelector("ds-timed-sheet")?.close();
		let e = this.dayKey();
		for (let t of Object.values(this.ctx.state.groups)) this.plans.has(this.planKey(t.id, e)) || this.loadPlan(t, e);
	}
	noticeText(e) {
		return this.ctx.t(`notice.${e.kind}`, {
			device: e.memberName ?? e.entityId ?? "",
			group: e.groupName ?? ""
		});
	}
	renderNotices(e) {
		if (!e.length) return b;
		let { t, narrow: n } = this.ctx;
		if (n) return v`<button class="banner notice-btn ${e[0]?.severity === "error" ? "error" : ""}" @click=${() => this.ctx.openSheet("notices")}>
        ${k("alert")}<span class="txt">${t("notice.count", { n: e.length })}</span>${k("chevronRight")}
      </button>`;
		let r = e.slice(0, 3);
		return v`<div class="stack" style="gap:8px">
      ${r.map((e) => v`<button class="banner notice-btn ${e.severity === "error" ? "error" : e.severity === "info" ? "info" : ""}" @click=${() => this.openNotice(e)}>
          ${k(e.severity === "info" ? "info" : "alert")}<span class="txt wrap">${this.noticeText(e)}</span>${k("chevronRight")}
        </button>`)}
      ${e.length > r.length ? v`<button class="btn ghost" @click=${() => this.ctx.openSheet("notices")}>${t("notice.more", { n: e.length - r.length })}</button>` : b}
    </div>`;
	}
	openNotice(e) {
		e.entityId && e.groupId ? this.ctx.openDevice(e.entityId, e.groupId) : e.groupId ? this.ctx.go({
			view: "group",
			id: e.groupId
		}) : this.ctx.openSheet("notices");
	}
	renderDevices(e) {
		let { t } = this.ctx;
		return e.members.length ? v`<div class="parts">
      ${q(gn(e), (e) => e.id, (t) => t.id === null ? this.deviceList(e, t.members) : this.renderPart(e, t))}
    </div>` : v`<p class="no-devices small muted wrap">${t("overview.no_devices")}</p>`;
	}
	renderPart(e, t) {
		let { t: n } = this.ctx, r = t.name || n("editor.subgroup_unnamed"), i = this.switching.get(this.scopeKey(e, t.id)) ?? Sn(e, t.id), a = !e.automation.hold && _n(e, t.id);
		return v`<section class="part" data-part=${t.id} aria-label=${r}>
      <label class="part-head">
        <span class="grow txt">
          <b class="wrap">${r}</b>
          <span class="small wrap">${n("group.count_on", {
			on: t.members.filter(R).length,
			total: t.members.length
		})} · ${n("group.by_hand")}</span>
          ${a ? v`<span class="small muted wrap" data-control="hold">${n("overview.hold", { reason: "subgroup_paused" })}</span>` : b}
        </span>
        <span class="switch"><input type="checkbox" role="switch" aria-label=${n("group.manual_of", { name: r })} .checked=${K(i)}
          ?disabled=${t.members.every((e) => !e.exists || L(e))} @change=${(n) => this.switchScope(e, t.id, n.target)} /></span>
      </label>
      ${t.members.some((e) => e.override) ? v`<div class="part-note"><span class="small wrap">${n("overview.part_manual")}</span><button class="btn" data-action="part-clear" @click=${() => void this.ctx.run(this.ctx.api.commandClear({
			group_id: e.id,
			subgroup_id: t.id ?? void 0
		}), n("toast.cleared"))}>${n("device.clear")}</button></div>` : b}
      ${this.deviceList(e, t.members)}
    </section>`;
	}
	deviceList(e, t) {
		let { t: n } = this.ctx;
		return v`<ul class="devices">
      ${q(t, (e) => e.id, (t) => {
			let r = t.exists && !L(t), i = this.switching.get(t.entity_id), a = i ?? R(t), o = r ? i === void 0 ? hr(t, n) ?? n(a ? "settings.state_on" : "settings.state_off") : n("exec.pending") : n("exec.unavailable");
			return v`<li><label class=${r ? "" : "off"} data-device=${t.entity_id}>
          <span class="grow txt"><span class="wrap">${z(t)}</span><span class="small muted wrap">${o}</span></span>
          <span class="switch"><input type="checkbox" role="switch" aria-label=${z(t)} .checked=${K(a)} ?disabled=${!r}
            @change=${(n) => {
				let r = n.target.checked;
				this.send(t.entity_id, r, this.ctx.api.commandSwitch({
					group_id: e.id,
					member_ids: [t.id],
					state: r
				}));
			}} /></span>
        </label></li>`;
		})}
    </ul>`;
	}
	timedName() {
		let e = this.ctx.state.groups[this.timed?.id ?? ""], t = e?.config.subgroups.find((e) => e.id === this.timed?.part);
		return t ? t.name || this.ctx.t("editor.subgroup_unnamed") : e?.name ?? "";
	}
	groupSwitch(e) {
		let { t } = this.ctx, n = xn(e), r = this.switching.get(e.id) ?? Sn(e, null);
		return ti({
			kind: "manual",
			label: t("group.manual_of", { name: e.name }),
			text: v`<b>${t("group.now", { state: r ? "on" : "off" })}</b><br />${t("group.by_hand")}`,
			on: r,
			disabled: !n.total || e.members.every((e) => !e.exists || L(e)),
			change: (t) => this.switchScope(e, null, t)
		});
	}
	renderControl(e) {
		let { t, fmt: n } = this.ctx, r = e.automation.hold, i = (e) => `${P(e, n)}\u00a0${N(e, n)}`, a = bn(e).map((n) => {
			let r = {
				n: n.memberIds.length,
				state: n.state ? "on" : "off",
				until: i(n.until)
			}, a = t("reason.temporary", r), o = e.config.subgroups.find((e) => e.id === n.part), s = o && (o.name || t("editor.subgroup_unnamed")), c = n.held ? n.all ? a : t("overview.device_note", {
				device: s ?? t("editor.devices_n", { n: r.n }),
				note: a
			}) : n.all ? t("overview.temp_all", r) : s ? t("overview.temp_part", {
				...r,
				name: s
			}) : t("overview.temp_some", r);
			return v`<div class="control temp" data-control="temporary">${k("clock", !0)}<span class="wrap">${c}</span>
        ${n.held ? b : v`<button class="btn" data-action="clear" @click=${() => void this.ctx.run(this.ctx.api.commandClear({
				group_id: e.id,
				member_ids: n.memberIds
			}), t("toast.cleared"))}>${t("device.clear")}</button>`}
      </div>`;
		});
		if (!r || !e.members.length) return a;
		let o = e.automation.paused_until;
		return v`${a}<div class="control" data-control="hold">${k("pause", !0)}<span class="wrap">${t("overview.hold", {
			reason: r,
			until: o ? i(o) : ""
		})}</span></div>`;
	}
	isVisible(e, t, n) {
		return !this.onlyNoteworthy || t === this.ctx.today && e.members.some((e) => e.temporary) || this.noteCount(this.groupNotes(e, t, n)) > 0;
	}
	groupNotes(e, t, n) {
		let { fmt: r, today: i } = this.ctx, a = n.filter((t) => t.groupId === e.id), o = t <= i ? ln(this.history, e.id, t, r).filter((t) => e.members.some((e) => e.id === t.memberId)) : [], s = new Set(a.map((e) => e.entityId)), c = new Set(yn(e) ? e.members.map((e) => e.id) : bn(e).flatMap((e) => e.part === null ? [] : e.memberIds));
		return {
			localNotices: a,
			changes: o,
			other: e.members.filter((e) => L(e) || t === i && mn(e) && (!c.has(e.id) || e.decision.code !== "temporary" || e.execution !== "pending" && e.decision.target !== (e.state === "on")) && (!s.has(e.entity_id) || cn(e.decision.code)))
		};
	}
	noteCount(e) {
		return e.localNotices.length + e.other.length + e.changes.length;
	}
	renderGroup(e, t, n, r) {
		let { fmt: i, state: a, t: o, today: s } = this.ctx, c = t === s, l = this.plans.get(this.planKey(e.id, t)), u = this.groupNotes(e, t, r), { localNotices: d, changes: f, other: p } = u, m = this.noteCount(u), ee = c && e.members.some((e) => cn(e.decision.code)), te = new Map(e.members.map((e) => [e.id, e])), ne = new Map(e.members.map((e) => [e.entity_id, z(e)]));
		return v`<section class="card" aria-label=${e.name} data-group=${e.id}>
      <div class="group-row">
        <ds-group-head .ctx=${this.ctx} .group=${e} .expanded=${this.expanded.has(e.id)} @group-toggle=${() => this.toggleGroup(e.id)}></ds-group-head>
        ${this.groupSwitch(e)}
      </div>
      ${this.renderControl(e)}
      ${this.expanded.has(e.id) ? this.renderDevices(e) : b}
      <div class="group-content">
        ${l === "error" ? v`<button class="btn" @click=${() => void this.loadPlan(e, t)}>${o("overview.plan_retry")}</button>` : Array.isArray(l) ? v`<ds-timebar data-tour="timebar" .soll=${l}
                .now=${c ? I(a.now, i) : null}
                label=${o("overview.group_plan", {
			name: e.name,
			day: n
		})}></ds-timebar>` : v`<span class="small muted" role="status">${o("overview.plan_loading")}</span>`}
        ${sn(e) ? v`<p class="small muted wrap">${o(t > s ? "overview.presence_future" : ee || f.length ? "overview.presence_effect" : "overview.presence_no_effect")}</p>` : b}
        ${m ? ni([e.id, t].join(":"), v`<details class="notes">
        <summary>${o("notice.count", { n: m })}</summary>
        ${d.map((e) => this.renderAlert(e, this.noticeText({
			...e,
			memberName: e.memberName ?? ne.get(e.entityId ?? "")
		})))}
        ${p.map((t) => {
			let n = z(t), r = L(t), a = pr(t.decision, {
				t: o,
				fmt: i,
				today: s
			}, t);
			return this.renderAlert({
				groupId: e.id,
				entityId: t.entity_id,
				severity: r ? "warn" : "info"
			}, r ? [o("overview.offline", { device: n }), c && cn(t.decision.code) ? a : ""].filter(Boolean).join(" · ") : o("overview.device_note", {
				device: n,
				note: a
			}));
		})}
        ${f.map((t) => {
			let n = te.get(t.memberId);
			return n ? this.renderAlert({
				groupId: e.id,
				entityId: n.entity_id,
				severity: "info"
			}, o(`overview.presence_${t.kind}`, {
				device: z(n),
				time: N(t.time, i)
			})) : b;
		})}
        </details>`) : b}
      </div>
    </section>`;
	}
	renderAlert(e, t) {
		return v`<button class="banner notice-btn ${e.severity === "error" ? "error" : e.severity === "info" ? "info" : ""}"
        @click=${() => this.openNotice(e)}>
      ${k(e.severity === "info" ? "info" : "alert")}<span class="txt wrap">${t}</span>${k("chevronRight")}
    </button>`;
	}
	dayText(e) {
		return this.ctx.t(this.offset === 0 ? "overview.sub_today" : this.offset > 0 ? "overview.sub_plan" : "overview.sub_past", { date: e });
	}
	renderDaySheet(e) {
		let { t, today: n } = this.ctx, r = [
			[-1, t("overview.yesterday")],
			[0, t("overview.today")],
			[1, t("overview.tomorrow")]
		];
		return v`<ds-sheet id="day" ?open=${this.dayOpen} heading=${t("overview.day_choice")} closeLabel=${t("common.close")} @sheet-closed=${() => this.dayOpen = !1}>
      ${this.dayOpen ? v`<div class="stack">
            <div class="seg" role="group" aria-label=${t("overview.day_choice")}>
              ${r.map(([e, t]) => v`<button class="btn chip" aria-pressed=${this.offset === e} @click=${() => this.offset = e}>${t}</button>`)}
            </div>
            <label class="field">${t("overview.pick_day")}
              <input
                type="date"
                .value=${e}
                min=${tn(n, -7)}
                @change=${(e) => {
			let t = e.target.value;
			t && e.target.validity.valid && (this.offset = Math.round((Date.parse(`${t}T00:00:00Z`) - Date.parse(`${n}T00:00:00Z`)) / 864e5));
		}}
              />
            </label>
            <label class="cb"><input type="checkbox" .checked=${this.onlyNoteworthy} @change=${(e) => this.onlyNoteworthy = e.target.checked} /><span>${t("overview.only_noteworthy")}</span></label>
          </div>` : b}
    </ds-sheet>`;
	}
	render() {
		let { t: e, fmt: t, state: n } = this.ctx, r = this.dayKey(), i = en(`${r}T12:00:00Z`, {
			...t,
			tz: "UTC"
		}), a = pn(n).filter((e) => e.kind !== "offline"), o = hn(n), s = o.map((e) => ({
			...e,
			groups: e.groups.filter((e) => this.isVisible(e, r, a))
		})).filter((e) => e.groups.length);
		return v`<div class="page lights" lang=${t.lang}>
      <div>
        <div class="page-head">
          <h1>${e("nav.overview")}</h1>
          <button class="btn" data-action="day" aria-haspopup="dialog" @click=${() => this.dayOpen = !0}>${k("calendar", !0)}<span class="wrap">${this.dayText(i)}</span></button>
        </div>
        ${this.onlyNoteworthy ? v`<p class="small muted">${e("overview.only_noteworthy")}</p>` : b}
      </div>
      ${this.renderNotices(a.filter((e) => !e.groupId))}
      ${n.master ? b : v`<div class="banner"><span class="grow wrap">${e("overview.master_off")}</span><button class="btn" @click=${() => this.ctx.openSheet("master")}>${e("master.resume")}</button></div>`}
      <div class="legend" aria-hidden="true">
        <span><i class="s"></i>${e("legend.soll")}</span>
        ${this.offset === 0 ? v`<span>${e("legend.now", { time: N(n.now, t) })}</span>` : b}
      </div>
      ${o.length ? s.length ? q(s, (e) => e.occasion, (t) => v`${ei(e, t.occasion, t.groups.length)}
              ${q(t.groups, (e) => e.id, (e) => this.renderGroup(e, r, i, a))}`) : v`<p class="muted">${e("notice.none")}</p>` : v`<div class="card empty stack" style="align-items:center">
            <h2>${e("overview.empty_title")}</h2>
            <p class="muted">${e("overview.empty_text")}</p>
            <button class="btn primary" @click=${() => this.ctx.openSheet("create")}>${k("plus")}${e("groups.new")}</button>
          </div>`}
    </div>
    ${this.renderDaySheet(r)}
    <ds-timed-sheet .ctx=${this.ctx} ?open=${!!this.timed} .initialState=${this.timed?.on ?? !0} heading=${e("timed.temporary_title", { name: this.timedName() })}
      @timed-closed=${() => this.timed = null} @timed-confirm=${(e) => void this.confirmTimed(e)}></ds-timed-sheet>`;
	}
};
D([E()], Z.prototype, "offset", void 0), D([E()], Z.prototype, "onlyNoteworthy", void 0), D([E()], Z.prototype, "dayOpen", void 0), D([E()], Z.prototype, "timed", void 0), D([E()], Z.prototype, "history", void 0), D([E()], Z.prototype, "plans", void 0), D([E()], Z.prototype, "expanded", void 0), D([E()], Z.prototype, "switching", void 0), Z = D([w("ds-overview")], Z);
// src/components/ds-search.ts
var ai = class extends O {
	constructor(...e) {
		super(...e), this.query = "", this.results = [], this.searched = !1, this.target = null, this.seq = 0, this.seenState = null;
	}
	static {
		this.styles = [A, c`
      :host {
        display: block;
      }
      .page {
        display: flex;
        flex-direction: column;
        gap: 12px;
        padding: 16px;
        max-width: 760px;
        margin: 0 auto;
      }
      .searchbox {
        position: relative;
      }
      .searchbox svg {
        position: absolute;
        inset-inline-start: 12px;
        top: 50%;
        transform: translateY(-50%);
        color: var(--ds-text2);
      }
      .searchbox input {
        padding-inline-start: 44px;
        min-height: 56px;
        font-size: 1.125rem;
        border: 2px solid var(--ds-outline);
      }
      h3.sec {
        font-size: 0.75rem;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        color: var(--ds-text2);
        margin-top: 8px;
      }
      .hit {
        padding: 12px 16px;
        display: flex;
        flex-wrap: wrap;
        gap: 12px;
        align-items: flex-start;
      }
      button.hitmain {
        all: unset;
        flex: 1 1 12rem;
        min-width: 0;
        cursor: pointer;
        min-height: 48px;
        display: block;
      }
      button.hitmain:focus-visible {
        outline: 2px solid var(--ds-accent);
        border-radius: 8px;
      }
    `];
	}
	firstUpdated() {
		this.shadowRoot?.querySelector("input")?.focus({ preventScroll: !0 }), this.run();
	}
	willUpdate(e) {
		if (e.has("ctx") && this.ctx?.state !== this.seenState) {
			let e = this.seenState === null;
			this.seenState = this.ctx?.state, !e && this.searched && (clearTimeout(this.liveTimer), this.liveTimer = setTimeout(() => void this.run(), 800));
		}
	}
	input(e) {
		this.query = e, clearTimeout(this.timer), this.timer = setTimeout(() => void this.run(), 180);
	}
	async run() {
		let e = ++this.seq, t = await this.ctx.run(this.ctx.api.search(this.query, 60));
		e === this.seq && t && (this.results = t.results, this.searched = !0);
	}
	lineCtx() {
		return {
			t: this.ctx.t,
			fmt: this.ctx.fmt,
			today: this.ctx.today
		};
	}
	hit(e) {
		let { t } = this.ctx, n = e.assignments.find((e) => !e.archived), r = e.assignments.filter((e) => e.archived), i = n?.decor_name || e.name || e.entity_id;
		return v`<div class="card hit">
      <span class="muted">${k(e.domain === "light" ? "bulb" : "plug")}</span>
      <button class="hitmain" @click=${() => this.ctx.openDevice(e.entity_id, n?.group_id)} aria-label=${t("device.open", { name: i })}>
        <b class="wrap">${i}</b>
        <div class="small muted wrap">${[
			e.name && e.name !== i ? e.name : "",
			e.area ?? "",
			e.entity_id
		].filter(Boolean).join(" · ")}</div>
        ${n ? v`<div class="small wrap"><b>${n.group_name}</b></div>` : b}
        ${e.line ? v`<div class="small wrap tone-muted">${pr(e.line, this.lineCtx())}</div>` : b}
        ${!n && r.length ? v`<div class="small muted wrap">${t("search.only_archive", { group: r.map((e) => e.group_name).join(", ") })}</div>` : b}
        ${n && r.length ? v`<div class="small muted wrap">${t("search.also_archive", { group: r.map((e) => e.group_name).join(", ") })}</div>` : b}
        ${e.blocked_by_groups.length ? v`<div class="small tone-warn wrap">${t("search.blocked_by_groups")}</div>` : b}
        ${e.exists ? b : v`<div class="small tone-error">${t("notice.missing", {
			device: e.entity_id,
			group: ""
		})}</div>`}
      </button>
      ${!n && e.exists && !e.blocked_by_groups.length ? v`<button class="btn" @click=${() => this.target = e}>${t("search.to_group")}</button>` : b}
    </div>`;
	}
	render() {
		let { t: e } = this.ctx, t = this.results.filter((e) => e.assignments.some((e) => !e.archived)), n = this.results.filter((e) => !e.assignments.some((e) => !e.archived) && e.assignments.length), r = this.results.filter((e) => !e.assignments.length);
		return v`<div class="page">
      <h1>${e("search.title")}</h1>
      <label class="searchbox">
        <span class="sr">${e("search.placeholder")}</span>
        ${k("search")}
        <input type="search" .value=${this.query} placeholder=${e("search.placeholder")} autocomplete="off" @input=${(e) => this.input(e.target.value)} />
      </label>
      <p class="muted small">${e("search.hint")}</p>
      ${t.length ? v`<h3 class="sec">${e("search.active")}</h3>${t.map((e) => this.hit(e))}` : b}
      ${n.length ? v`<h3 class="sec">${e("search.archive")}</h3>${n.map((e) => this.hit(e))}` : b}
      ${r.length ? v`<h3 class="sec">${e("search.free")}</h3>${r.map((e) => this.hit(e))}` : b}
      ${this.searched && !this.results.length ? v`<p class="muted">${e("search.none")}</p>` : b}
    </div>
    ${this.renderAssign()}`;
	}
	renderAssign() {
		let { t: e, state: t } = this.ctx, n = this.target;
		return v`<ds-sheet id="assign" ?open=${!!n} heading=${e("search.to_group")} closeLabel=${e("common.close")} @sheet-closed=${() => this.target = null}>
      ${n ? v`<div class="stack">
            <p class="wrap">${e("search.assign_text", { device: n.name ?? n.entity_id })}</p>
            ${t.group_order.map((e) => t.groups[e]).filter((e) => !!e).map((e) => v`<button class="btn" @click=${() => void this.assign(n, e?.id ?? "")}>${e?.name}</button>`)}
          </div>` : b}
    </ds-sheet>`;
	}
	async assign(e, t) {
		let n = await this.ctx.run(this.ctx.api.memberAdd({
			group_id: t,
			entity_id: e.entity_id
		}), this.ctx.t("toast.added"));
		this.shadowRoot?.querySelector("#assign")?.close(), n && this.run();
	}
};
D([E()], ai.prototype, "query", void 0), D([E()], ai.prototype, "results", void 0), D([E()], ai.prototype, "searched", void 0), D([E()], ai.prototype, "target", void 0), ai = D([w("ds-search")], ai);
// src/components/ds-tour.ts
var oi = [
	{
		key: "overview",
		view: { view: "overview" }
	},
	{
		key: "statusline",
		view: { view: "overview" },
		anchor: "[data-tour=statusline]"
	},
	{
		key: "automation",
		view: { view: "groups" },
		anchor: "[data-tour=automation]"
	},
	{
		key: "search",
		view: { view: "overview" },
		anchor: "[data-tour=nav-search]"
	},
	{
		key: "help",
		view: { view: "overview" },
		anchor: "[data-tour=help]"
	}
], si = [
	{
		key: "overview",
		view: { view: "overview" }
	},
	{
		key: "statusline",
		view: { view: "overview" },
		anchor: "[data-tour=statusline]"
	},
	{
		key: "timebar",
		view: { view: "overview" },
		anchor: "[data-tour=timebar]"
	},
	{
		key: "temporary",
		view: { view: "overview" },
		anchor: "[data-tour=manual]"
	},
	{
		key: "manual",
		view: { view: "overview" }
	},
	{
		key: "automation",
		view: { view: "groups" },
		anchor: "[data-tour=automation]"
	},
	{
		key: "groups",
		view: { view: "groups" },
		anchor: "[data-tour=nav-groups]"
	},
	{
		key: "season",
		view: { view: "groups" },
		anchor: "[data-tour=season]"
	},
	{
		key: "archive",
		view: { view: "groups" },
		anchor: "[data-tour=archive]"
	},
	{
		key: "editor",
		view: {
			view: "group",
			id: "demo-group"
		},
		anchor: "[data-tour=editor-blocks]"
	},
	{
		key: "names",
		view: {
			view: "group",
			id: "demo-group"
		}
	},
	{
		key: "search",
		view: { view: "overview" },
		anchor: "[data-tour=nav-search]"
	},
	{
		key: "history",
		view: { view: "overview" },
		anchor: "[data-tour=nav-history]"
	},
	{
		key: "dashboard",
		view: { view: "overview" },
		anchor: "[data-tour=help]"
	}
];
function ci(e, t) {
	let n = e.shadowRoot;
	if (n) {
		let e = ci(n, t);
		if (e) return e;
	}
	let r = [...e.querySelectorAll(t)].find((e) => e.getClientRects().length > 0);
	if (r) return r;
	for (let n of e.querySelectorAll("*")) {
		let e = n.shadowRoot;
		if (e) {
			let n = ci(e, t);
			if (n) return n;
		}
	}
	return null;
}
var Q = class extends O {
	constructor(...e) {
		super(...e), this.phase = "intro", this.card = 0, this.steps = [], this.index = 0, this.rect = null, this.onResize = () => this.measure();
	}
	static {
		this.styles = [A, c`
      :host {
        position: fixed;
        inset: 0;
        z-index: 50;
        display: block;
      }
      .scrim {
        position: absolute;
        inset: 0;
        background: rgb(8 12 30 / 0.5);
      }
      .spot {
        position: absolute;
        border-radius: 12px;
        box-shadow: 0 0 0 9999px rgb(8 12 30 / 0.55);
        pointer-events: none;
        outline: 3px solid var(--ds-accent);
      }
      .card {
        position: absolute;
        background: var(--ds-card-solid);
        color: var(--ds-text);
        border-radius: var(--ds-radius);
        padding: 18px;
        width: min(420px, calc(100vw - 24px));
        box-shadow: 0 12px 40px rgb(0 0 0 / 0.35);
        display: flex;
        flex-direction: column;
        gap: 12px;
      }
      .center {
        inset-inline-start: 50%;
        top: 50%;
        transform: translate(-50%, -50%);
      }
      .dots {
        display: flex;
        gap: 6px;
        justify-content: center;
      }
      .dots i {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background: var(--ds-line);
      }
      .dots i.on {
        background: var(--ds-accent);
      }
      .actions {
        display: flex;
        gap: 10px;
        flex-wrap: wrap;
        justify-content: flex-end;
      }
    `];
	}
	connectedCallback() {
		super.connectedCallback(), window.addEventListener("resize", this.onResize);
	}
	disconnectedCallback() {
		clearTimeout(this.retry), window.removeEventListener("resize", this.onResize), super.disconnectedCallback();
	}
	start(e) {
		this.steps = e, this.index = 0, this.phase = "tour", this.enter();
	}
	enter() {
		let e = this.steps[this.index];
		e && (this.goTo(e.view), setTimeout(() => this.measure(), 450));
	}
	measure(e = 0) {
		clearTimeout(this.retry);
		let t = this.steps[this.index];
		if (this.phase !== "tour" || !t?.anchor) {
			this.rect = null;
			return;
		}
		let n = ci(this.host, t.anchor), r = n?.closest("details");
		r && (r.open = !0), n?.scrollIntoView({
			block: "center",
			behavior: "instant"
		});
		let i = n?.getBoundingClientRect();
		this.rect = i && i.width > 0 && i.height > 0 ? i : null, !this.rect && e < 6 && (this.retry = setTimeout(() => this.measure(e + 1), 250));
	}
	updated(e) {
		(e.has("index") || e.has("phase")) && this.measure();
	}
	finish() {
		this.ctx.api.tour(!0).catch(() => void 0), this.onFinish();
	}
	cardStyle() {
		let e = this.rect;
		if (!e) return "";
		let t = e.bottom + 12, n = t + 230 < window.innerHeight, r = e.top - 12 - 230 >= 8;
		return `top:${n ? t : r ? e.top - 12 - 230 : Math.max(8, window.innerHeight - 250)}px;inset-inline-start:${Math.max(12, Math.min(window.innerWidth - 12 - Math.min(420, window.innerWidth - 24), e.left))}px;`;
	}
	render() {
		let { t: e } = this.ctx;
		if (this.phase === "intro") {
			let t = [
				"idea1",
				"idea2",
				"idea3"
			], n = t[this.card] ?? "idea1", r = this.card === t.length - 1;
			return v`<div class="scrim"></div>
        <div class="card center" role="dialog" aria-modal="true" aria-label=${e("tour.title")}>
          <h2 class="wrap">${e(`tour.${n}_title`)}</h2>
          <p class="wrap">${e(`tour.${n}`)}</p>
          <div class="dots">${t.map((e, t) => v`<i class=${t === this.card ? "on" : ""}></i>`)}</div>
          <div class="actions">
            <button class="btn ghost" @click=${() => this.finish()}>${e("tour.later")}</button>
            ${this.card > 0 ? v`<button class="btn" @click=${() => --this.card}>${e("common.back")}</button>` : b}
            <button class="btn primary" @click=${() => r ? this.phase = "choose" : this.card += 1}>${e("common.next")}</button>
          </div>
        </div>`;
		}
		if (this.phase === "choose") return v`<div class="scrim"></div>
        <div class="card center" role="dialog" aria-modal="true" aria-label=${e("tour.choose")}>
          <h2 class="wrap">${e("tour.choose")}</h2>
          <button class="btn primary" @click=${() => this.start(oi)}>${e("tour.short")}</button>
          <button class="btn" @click=${() => this.start(si)}>${e("tour.long")}</button>
          <button class="btn ghost" @click=${() => this.finish()}>${e("tour.later")}</button>
        </div>`;
		let t = this.steps[this.index];
		if (!t) return b;
		let n = this.rect, r = this.index === this.steps.length - 1;
		return v`${n ? v`<div class="spot" style="top:${n.top - 6}px;left:${n.left - 6}px;width:${n.width + 12}px;height:${n.height + 12}px"></div>` : v`<div class="scrim"></div>`}
      <div class="card ${n ? "" : "center"}" style=${this.cardStyle()} role="dialog" aria-modal="true" aria-label=${e("tour.title")}>
        <span class="small muted">${e("tour.step", {
			n: this.index + 1,
			total: this.steps.length
		})}</span>
        <h2 class="wrap">${e(`tour.s_${t.key}_title`)}</h2>
        <p class="wrap">${e(`tour.s_${t.key}`)}</p>
        <div class="actions">
          <button class="btn ghost" @click=${() => this.finish()}>${k("close", !0)}${e("tour.end")}</button>
          ${this.index > 0 ? v`<button class="btn" @click=${() => {
			--this.index, this.enter();
		}}>${e("common.back")}</button>` : b}
          <button class="btn primary" @click=${() => r ? this.finish() : (this.index += 1, this.enter())}>${e(r ? "tour.done" : "common.next")}</button>
        </div>
      </div>`;
	}
};
D([T({ attribute: !1 })], Q.prototype, "host", void 0), D([T({ attribute: !1 })], Q.prototype, "goTo", void 0), D([T({ attribute: !1 })], Q.prototype, "onFinish", void 0), D([E()], Q.prototype, "phase", void 0), D([E()], Q.prototype, "card", void 0), D([E()], Q.prototype, "steps", void 0), D([E()], Q.prototype, "index", void 0), D([E()], Q.prototype, "rect", void 0), Q = D([w("ds-tour")], Q);
// src/demo.ts
var li = "demo-group";
function ui(e, t, n, r = {}) {
	return {
		id: `m${e}`,
		entity_id: n,
		decor_name: t,
		subgroup_id: null,
		order: e,
		name: `Steckdose ${e}`,
		state: "on",
		exists: !0,
		decision: {
			target: !0,
			stage: 8,
			code: "on_schedule",
			until: null,
			notes: [],
			extra: []
		},
		override: null,
		temporary: null,
		execution: null,
		...r
	};
}
function di(e, t) {
	let n = {
		id: li,
		name: "Demo",
		occasion: "weihnachten",
		windows: [{
			id: "abend",
			label: "Abend",
			start: {
				type: "sun",
				event: "sunset",
				offset_min: -30,
				not_before: null,
				not_after: null
			},
			end: {
				type: "time",
				time: "01:00",
				not_before: null,
				not_after: null
			},
			end_next_day: !0,
			weekdays: null
		}],
		season: null,
		pattern: {
			on: {
				mode: "simultaneous",
				interval: null,
				jitter_min: 0
			},
			off: {
				mode: "simultaneous",
				interval: null,
				jitter_min: 0,
				like_on: !0,
				reverse: !1
			}
		},
		presence: {
			mode: "none",
			early_off_at: null,
			sources: []
		},
		subgroups: [],
		members: []
	}, r = new Date(Date.parse(t) + 144e5).toISOString(), i = [
		ui(1, "Fenstersterne", "switch.demo_1", { decision: {
			target: !0,
			stage: 8,
			code: "on_schedule",
			until: r,
			notes: [],
			extra: []
		} }),
		ui(2, "Lichterkette Tür", "switch.demo_2", {
			state: "off",
			decision: {
				target: !1,
				stage: 7,
				code: "away",
				until: r,
				notes: [],
				extra: []
			}
		}),
		ui(3, "Baum", "switch.demo_3", {
			override: {
				state: !0,
				since: t,
				until: r,
				source: "user",
				user_id: null
			},
			decision: {
				target: !0,
				stage: 4,
				code: "manual",
				until: r,
				notes: [],
				extra: [["source", "user"]]
			}
		})
	];
	n.members = i.map((e) => ({
		id: e.id,
		entity_id: e.entity_id,
		decor_name: e.decor_name,
		subgroup_id: null,
		order: e.order
	}));
	let a = {
		id: li,
		name: "Demo",
		occasion: "weihnachten",
		revision: 1,
		status: "partly_manual",
		automation: {
			enabled: !0,
			paused_until: null,
			subgroups: {},
			hold: null
		},
		next_switch: r,
		last_switch: null,
		in_window: !0,
		deko_on: !0,
		members: i,
		config: n,
		plan: {
			today: [],
			tomorrow: []
		}
	};
	return {
		now: t,
		revision: 1,
		master: !0,
		settings: e?.settings ?? {
			dawn_rule: !0,
			history_days: 14,
			echo_s: 45,
			settle_s: 60
		},
		occasions: e?.occasions ?? [],
		templates: e?.templates ?? [],
		group_order: [li],
		groups: { [li]: a },
		archived: {},
		problems: [],
		conflicts: []
	};
}
function fi(e, t, n) {
	if (e.view !== "group") return e;
	if (t) return {
		...e,
		id: li
	};
	let r = n ? [...(n.group_order ?? []).filter((e) => e in n.groups), ...Object.keys(n.groups)] : [];
	return r[0] ? {
		view: "group",
		id: r[0]
	} : { view: "groups" };
}
// src/i18n/de.json
var pi = /* @__PURE__ */ t({ default: () => mi }), mi = {
	"archive.auto_on": "Automatik gleich einschalten",
	"archive.blocked_note": "{n, plural, one {Erst # Konflikt lösen.} other {Erst # Konflikte lösen.}}",
	"archive.conflict_in": "{device} steckt in {group}",
	"archive.conflict_via": "(über {device})",
	"archive.conflicts_title": "{n, plural, one {Gesperrt: # Gerät steckt schon in einer aktiven Gruppe} other {Gesperrt: # Geräte stecken schon in aktiven Gruppen}}",
	"archive.devices": "{n, plural, one {# Gerät} other {# Geräte}}",
	"archive.empty": "Das Archiv ist leer.",
	"archive.keep": "Behalten",
	"archive.missing_title": "{n, plural, one {# Gerät gibt es in Home Assistant nicht mehr} other {# Geräte gibt es in Home Assistant nicht mehr}}",
	"archive.move_here": "Hierher verschieben",
	"archive.move_marked": "Wird beim Wiederherstellen hierher verschoben (dort entfernt, ohne Ausschalten).",
	"archive.preview_none": "Nichts schaltet sofort.",
	"archive.preview_off": "Nichts schaltet – die Automatik bleibt aus, bis du sie einschaltest.",
	"archive.preview_title": "Schaltet sofort:",
	"archive.remove": "Entfernen",
	"archive.remove_there": "Dort entfernen",
	"archive.restore": "Wiederherstellen",
	"archive.restore_note": "Alte Pausen, Handbetriebe und „Vorübergehend“-Befehle werden nie wiederbelebt.",
	"archive.restore_title": "{name} wiederherstellen",
	"archive.since": "seit {date}",
	"archive.title": "Archiv ({n})",
	"archive.will_keep": "Bleibt in der Gruppe und wird als fehlend angezeigt.",
	"archive.will_remove": "Wird nach dem Wiederherstellen entfernt.",
	"archive.will_replace": "Wird nach dem Wiederherstellen durch {name} ersetzt.",
	"chain.controlled": "Gruppe wird gesteuert (Schalter, Automatik, Pause, Saison)",
	"chain.early_end": "Frühes Ende der Untergruppe nicht erreicht",
	"chain.exists": "Gerät existiert in HA",
	"chain.manual": "Kein Handbetrieb",
	"chain.on": "Sonst an",
	"chain.presence": "Anwesenheit erlaubt es",
	"chain.temporary": "Kein „Vorübergehend“-Befehl",
	"chain.window": "Im Zeitfenster",
	"check.duplicate_id": "Eine ID kommt doppelt vor.",
	"check.early_end_later_than_group": "Eine Untergruppe darf nicht später enden als die Gruppe.",
	"check.early_off_never_effective": "„Früher aus“ liegt nie innerhalb eines Zeitfensters und wirkt deshalb nie.",
	"check.early_off_without_time": "„Früher aus, wenn jemand da ist“ braucht eine Uhrzeit.",
	"check.end_before_start": "Das Saisonende liegt vor dem Beginn.",
	"check.group_archived": "Die Gruppe ist archiviert.",
	"check.invalid": "Ungültige Einstellung.",
	"check.invalid_anchor": "Der Bezugstag im Saisonzeitraum ist ungültig.",
	"check.invalid_day": "Diesen Tag gibt es in diesem Monat nicht (Saisonzeitraum).",
	"check.invalid_entity": "Nur Schalter und Lichter können Deko-Geräte sein.",
	"check.invalid_id": "Ungültige Gruppen-ID.",
	"check.invalid_interval": "Der Abstand zwischen den Schaltschritten ist ungültig (gilt für An und Aus).",
	"check.invalid_month": "Der Monat im Saisonzeitraum ist ungültig.",
	"check.invalid_time": "Uhrzeiten ohne Zeitzone angeben.",
	"check.invalid_weekdays": "Bitte mindestens einen Wochentag wählen.",
	"check.light_profile_needs_light": "Lichtprofile sind nur für Lampen verfügbar.",
	"check.light_profile_unknown_member": "Das Lichtprofil verweist auf ein unbekanntes Gerät.",
	"check.longer_than_a_year": "Der Saisonzeitraum ist länger als ein Jahr.",
	"check.member_conflict": "Ein Gerät steckt schon in einer anderen aktiven Gruppe.",
	"check.negative_jitter": "Die Zufallsabweichung darf nicht negativ sein.",
	"check.not_before_after_not_after": "„Nicht vor“ liegt nach „nicht nach“.",
	"check.offset_too_large": "Der Tagesversatz im Saisonzeitraum ist zu groß.",
	"check.other": "Ungültige Einstellung.",
	"check.out_of_range": "Ein Zahlenwert liegt außerhalb des erlaubten Bereichs.",
	"check.own_entity": "Schalter von Deko-Zeitplan selbst können keine Deko-Geräte sein.",
	"check.presence_without_source": "Für die Anwesenheitsregel fehlt eine Quelle.",
	"check.schema": "Ungültige Eingabe.",
	"check.stale_revision": "Die Konfiguration wurde inzwischen geändert. Bitte neu laden.",
	"check.unknown_subgroup": "Ein Gerät verweist auf eine Untergruppe, die es nicht gibt.",
	"check.unknown_window": "Eine Untergruppe verweist auf ein Zeitfenster, das es nicht gibt.",
	"check.window_never_valid": "Dieses Zeitfenster entfällt an jedem Tag (Ende liegt nie nach dem Beginn).",
	"common.back": "Zurück",
	"common.cancel": "Abbrechen",
	"common.close": "Schließen",
	"common.loading": "Lädt\xA0…",
	"common.minus1": "1 weniger",
	"common.minus30s": "30 Sekunden weniger",
	"common.minus5": "5 Minuten weniger",
	"common.next": "Weiter",
	"common.plus1": "1 mehr",
	"common.plus30s": "30 Sekunden mehr",
	"common.plus5": "5 Minuten mehr",
	"common.undo": "Rückgängig",
	"create.do": "Gruppe anlegen",
	"create.template": "Vorlage",
	"date.advent_1": "1. Advent",
	"date.day": "Tag",
	"date.days": "Tage",
	"date.easter_sunday": "Ostersonntag",
	"date.fixed": "Festes Datum",
	"date.month": "Monat",
	"device.actions": "Aktionen",
	"device.chain": "Prüfkette jetzt",
	"device.clear": "Zurück zur Automatik",
	"device.control": "Steuerung: {value}",
	"device.controlled": "die Gruppe wird gesteuert",
	"device.events": "Ereignisse am {date}",
	"device.in_archive": "Nur im Archiv: {group}",
	"device.missing_hint": "Dieses Gerät gibt es in Home Assistant nicht mehr. Durch ein neues ersetzen (Name, Untergruppe und Position bleiben) oder entfernen.",
	"device.no_events": "Keine Ereignisse an diesem Tag.",
	"device.open": "Details zu {name} öffnen",
	"device.remove": "Aus Gruppe entfernen",
	"device.turn_off": "Jetzt ausschalten",
	"device.turn_on": "Jetzt einschalten",
	"device.unassigned": "Dieses Gerät steckt in keiner aktiven Gruppe.",
	"device.week": "Letzte 7 Tage",
	"discard.leave": "Verwerfen",
	"discard.stay": "Weiter bearbeiten",
	"discard.text": "Deine Änderungen an dieser Gruppe sind noch nicht gespeichert.",
	"discard.title": "Änderungen verwerfen?",
	"edge.clock": "Uhrzeit",
	"edge.not_after": "Spätestens",
	"edge.not_before": "Frühestens",
	"edge.sunrise": "Sonnenaufgang",
	"edge.sunset": "Sonnenuntergang",
	"edge.time": "Uhrzeit",
	"editor.add": "Hinzufügen",
	"editor.add_devices": "Geräte",
	"editor.add_subgroup": "Untergruppe",
	"editor.add_window": "Zeitfenster",
	"editor.advanced": "Erweiterte Einstellungen zeigen",
	"editor.already_here": "schon hier",
	"editor.as_text": "Als Text anzeigen",
	"editor.clear_all": "Alle zurück zur Automatik",
	"editor.computed": "= {start}–{end} heute",
	"editor.decor_name": "Deko-Name",
	"editor.device_missing": "gibt es in HA nicht mehr",
	"editor.devices": "Geräte ({n})",
	"editor.devices_n": "{n, plural, one {# Gerät} other {# Geräte}}",
	"editor.discard": "Verwerfen",
	"editor.early_at": "Zu Uhrzeit oder Sonnenzeit",
	"editor.early_before_end": "Minuten vor Gruppenende",
	"editor.early_end": "Früher aus",
	"editor.early_none": "Nein",
	"editor.end": "Ende",
	"editor.end_next_day": "Ende am Folgetag",
	"editor.errors": "{n, plural, one {# Problem} other {# Probleme}} – Speichern noch nicht möglich",
	"editor.help_devices": "Die Steckdosen und Lichter dieser Gruppe. Deko-Name = vorübergehender Name für diese Saison (der Home-Assistant-Name bleibt). Ein Gerät steckt nur in einer aktiven Gruppe – „hierher verschieben“ übernimmt es. „Ersetzen“ tauscht eine defekte Steckdose und behält Name, Untergruppe und Position.",
	"editor.help_how": "Wie die Geräte zu Beginn und Ende eines Fensters schalten: alle gleichzeitig, nacheinander oder in zufälliger Reihenfolge mit Pausen. Hilft bei schwachem Funknetz.",
	"editor.help_of": "Hilfe: {name}",
	"editor.help_presence": "Anwesenheit ist optional: nur wenn jemand da ist, oder früher aus, wenn jemand da ist. Fehlen die Anwesenheitsdaten, gilt der reine Zeitplan.",
	"editor.help_preview": "Was die Gruppe heute, morgen oder in den nächsten 7 Tagen mit den aktuellen (auch ungespeicherten) Einstellungen tut.",
	"editor.help_subgroups": "Teile der Gruppe mit eigenen Regeln: Fenster abwählen, früher aus, eigene Anwesenheit. Die Geräte ordnest du oben unter „Geräte“ zu. Der Zeitplan schaltet eine Untergruppe nur innerhalb der Fenster der Gruppe ein.",
	"editor.help_when": "Zeitfenster, in denen die Deko leuchtet: feste Uhrzeit oder Sonnenaufgang/-untergang ± Minuten, auf Wunsch nur an manchen Wochentagen. Vorlagen ersetzen alle Fenster. Der Saisonzeitraum begrenzt die ganze Gruppe jedes Jahr auf einen Datumsbereich.",
	"editor.how": "Wie",
	"editor.impact": "{n, plural, one {Beim Speichern wird # Gerät sofort mit dem Plan abgeglichen} other {Beim Speichern werden # Geräte sofort mit dem Plan abgeglichen}}",
	"editor.main_part": "Hauptgruppe",
	"editor.move_down": "Nach unten",
	"editor.move_here": "Hierher verschieben",
	"editor.move_up": "Nach oben",
	"editor.name": "Name",
	"editor.names_reset": "Deko-Namen zurücksetzen\xA0…",
	"editor.names_reset_do": "Namen löschen",
	"editor.names_reset_text": "{n, plural, one {# Name wird} other {# Namen werden}} gelöscht. Es wird nichts geschaltet.",
	"editor.no_devices": "Noch keine Geräte",
	"editor.not_found": "Diese Gruppe gibt es nicht.",
	"editor.occasion": "Anlass",
	"editor.off": "Aus",
	"editor.on": "Ein",
	"editor.presence": "Anwesenheit",
	"editor.presence_inherit": "Wie die Gruppe",
	"editor.presence_none": "Keine",
	"editor.presence_own": "Eigene Einstellung",
	"editor.preview": "Tagesvorschau",
	"editor.preview_day_none": "Nichts geplant.",
	"editor.preview_none": "Heute nichts geplant",
	"editor.preview_sticky": "Heute: an {on} · aus {off}",
	"editor.preview_today": "Heute",
	"editor.preview_tomorrow": "Morgen",
	"editor.preview_week": "7 Tage",
	"editor.pv_off": "{what} aus",
	"editor.pv_on": "{what} an",
	"editor.reload": "Neu laden",
	"editor.remote_changed": "Diese Gruppe wurde woanders geändert. Deine Änderungen sind noch nicht gespeichert.",
	"editor.remove_device": "{name} entfernen",
	"editor.remove_subgroup_of": "Untergruppe {name} entfernen",
	"editor.remove_window": "Fenster entfernen",
	"editor.save": "Speichern",
	"editor.save_bar": "Speichern",
	"editor.season": "Nur in einem Zeitraum",
	"editor.season_from": "Von (einschließlich)",
	"editor.season_hint": "Wiederholt sich jedes Jahr von selbst.",
	"editor.season_on": "Saison",
	"editor.season_suggest": "Vorschlag für diesen Anlass übernehmen",
	"editor.season_title": "Zeitraum im Jahr",
	"editor.season_to": "Bis (einschließlich)",
	"editor.start": "Beginn",
	"editor.sub_assign": "Geräte zuordnen",
	"editor.sub_assign_hint": "Noch keine Geräte. Du ordnest sie oben unter „Geräte“ zu: beim Gerät die Untergruppe auswählen.",
	"editor.sub_auto_hint": "Aus: Die Automatik schaltet kein Gerät dieser Untergruppe mehr, auch nicht nach den Zeiten der Hauptgruppe. Von Hand schalten geht weiter.",
	"editor.sub_auto_now": "Wirkt sofort, ohne Speichern.",
	"editor.sub_auto_on": "Geräte automatisch schalten",
	"editor.sub_auto_unsaved": "Verfügbar, sobald die Untergruppe gespeichert ist.",
	"editor.sub_general": "Name und Geräte",
	"editor.sub_no_rules": "keine eigenen Regeln",
	"editor.sub_rules_hint": "Aus: Die eigenen Regeln dieser Untergruppe (Fenster, früher aus, Anwesenheit) werden ignoriert, ihre Geräte schalten genau wie die Hauptgruppe. Die Regeln bleiben gespeichert.",
	"editor.sub_rules_ignored": "Regeln ignoriert",
	"editor.sub_rules_on": "Eigene Regeln anwenden",
	"editor.sub_without": "ohne {windows}",
	"editor.subgroup": "Untergruppe",
	"editor.subgroup_name": "Name der Untergruppe",
	"editor.subgroup_presence": "Anwesenheit der Untergruppe",
	"editor.subgroup_unnamed": "Untergruppe",
	"editor.subgroup_windows": "Fenster, die diese Untergruppe nutzt",
	"editor.subgroups": "Untergruppen ({n})",
	"editor.subgroups_empty_short": "Keine – alles schaltet zusammen",
	"editor.subgroups_explain": "Untergruppen schalten mit der Gruppe und können nur einschränken – z. B. früher aus oder eigene Anwesenheit.",
	"editor.templates": "Vorlagen",
	"editor.unnamed": "Gruppe ohne Namen",
	"editor.unsaved": "Ungespeicherte Änderungen",
	"editor.weekdays": "Wochentage",
	"editor.when": "Wann",
	"editor.when_none": "Noch kein Zeitfenster",
	"editor.window_name": "Name des Fensters",
	"editor.window_skipped": "Fenster entfällt heute ({reason})",
	"editor.window_unnamed": "Fenster",
	"error.device_conflict": "Ein Gerät steckt schon in einer anderen aktiven Gruppe.",
	"error.duration_or_until": "Bitte genau eins angeben: Dauer oder Uhrzeit.",
	"error.entity_required": "Bitte ein Gerät auswählen.",
	"error.error": "Etwas ist schiefgegangen.",
	"error.group_archived": "Eine archivierte Gruppe lässt sich nicht bearbeiten. Erst wiederherstellen.",
	"error.group_or_config": "Interner Fehler: Gruppe oder Entwurf fehlt.",
	"error.invalid_config": "Die Einstellungen sind ungültig.",
	"error.invalid_group": "Die Gruppe ist ungültig.",
	"error.no_dawn": "Für heute gibt es keinen Tagesanbruch (kein Sonnenaufgang).",
	"error.not_loaded": "Der Deko-Zeitplan ist nicht geladen.",
	"error.revision_required": "Interner Fehler: Stand fehlt. Bitte neu laden.",
	"error.same_group": "Das Gerät ist schon in dieser Gruppe.",
	"error.stale_revision": "Das wurde inzwischen geändert. Neu laden und erneut versuchen.",
	"error.unauthorized": "Das dürfen nur Administratoren.",
	"error.unknown_group": "Diese Gruppe gibt es nicht mehr. Bitte neu laden.",
	"error.unknown_history": "Diesen gespeicherten Stand gibt es nicht mehr.",
	"error.unknown_member": "Dieses Gerät gehört nicht mehr zur Gruppe. Bitte neu laden.",
	"error.unknown_subgroup": "Diese Untergruppe gibt es nicht mehr. Bitte neu laden.",
	"error.unknown_template": "Diese Vorlage gibt es nicht mehr.",
	"error.until_in_past": "Die Uhrzeit liegt in der Vergangenheit.",
	"exec.failed": "fehlgeschlagen",
	"exec.pending": "wartet auf Bestätigung",
	"exec.unavailable": "nicht erreichbar",
	"group.archive": "Archivieren",
	"group.automation": "Automatik",
	"group.automation_of": "Automatik von {name}",
	"group.automation_off": "aus",
	"group.automation_on": "an",
	"group.automation_paused": "pausiert",
	"group.by_hand": "von Hand schalten",
	"group.copy_name": "{name} (Kopie)",
	"group.count_on": "{on} von {total} an",
	"group.delete": "Löschen",
	"group.duplicate": "Duplizieren",
	"group.manual_of": "{name} von Hand ein- oder ausschalten",
	"group.more": "Weitere Aktionen für {name}",
	"group.next": "Nächste Schaltung: {when}",
	"group.next_none": "Keine Schaltung geplant",
	"group.now": "{state, select, on {Jetzt an} other {Jetzt aus}}",
	"group.open": "Gruppe {name} öffnen",
	"group.save_template": "Als Vorlage speichern",
	"group.unreachable": "{n} nicht erreichbar",
	"groups.count": "{n, plural, one {# Gruppe} other {# Gruppen}}",
	"groups.new": "Gruppe",
	"groups.subtitle": "{groups, plural, one {# aktive Gruppe} other {# aktive Gruppen}} · {occasions, plural, one {# Anlass} other {# Anlässe}}",
	"hist.action.baseline": "Ausgangsstand",
	"hist.action.config_apply": "Konfiguration übernommen",
	"hist.action.entity_renamed": "Gerät in Home Assistant umbenannt",
	"hist.action.group_archive": "Gruppe archiviert",
	"hist.action.group_create": "Gruppe angelegt",
	"hist.action.group_delete": "Gruppe gelöscht",
	"hist.action.group_duplicate": "Gruppe dupliziert",
	"hist.action.group_restore": "Gruppe wiederhergestellt",
	"hist.action.group_update": "Gruppe bearbeitet",
	"hist.action.member_add": "Gerät hinzugefügt",
	"hist.action.member_move": "Gerät verschoben",
	"hist.action.member_remove": "Gerät entfernt",
	"hist.action.member_reorder": "Reihenfolge geändert",
	"hist.action.member_replace": "Gerät ersetzt",
	"hist.action.member_set": "Gerät bearbeitet",
	"hist.action.names_reset": "Deko-Namen zurückgesetzt",
	"hist.action.other": "Änderung",
	"hist.action.restore": "älteren Stand wiederhergestellt",
	"hist.action.season_end": "Saison beendet",
	"hist.action.season_start": "Saison gestartet",
	"hist.action.settings": "Einstellungen geändert",
	"hist.back_online": "Gerät wieder erreichbar",
	"hist.command": "Geschaltet: {state, select, on {an} off {aus} other {?}} ({reason})",
	"hist.config": "Konfiguration geändert: {action}",
	"hist.debounce": "Gerät meldet {state, select, on {an} off {aus} other {eine Änderung}} – kurz abwarten, ob es dabei bleibt",
	"hist.external_ignored": "Schaltung von außen ignoriert, Gruppe wird nicht gesteuert ({source, select, user {Benutzer} automation {Automation} other {am Gerät oder außerhalb von HA}})",
	"hist.failed": "{state, select, on {Einschalten} off {Ausschalten} other {Schalten}} fehlgeschlagen",
	"hist.ha_start": "Home Assistant gestartet",
	"hist.ha_stop": "Home Assistant beendet",
	"hist.history_gap_offline": "Home Assistant war ausgeschaltet – verpasste Schaltungen werden nachgeholt",
	"hist.history_gap_unknown": "Home Assistant wurde unerwartet beendet – Ausfallzeit unbekannt, verpasste Schaltungen werden nachgeholt",
	"hist.manual_detected": "Von außen {state, select, on {eingeschaltet} off {ausgeschaltet} other {geschaltet}} ({source, select, user {Benutzer} automation {Automation} other {am Gerät oder außerhalb von HA}}) – Handbetrieb",
	"hist.member_conflict": "Gerät in zwei Gruppen",
	"hist.not_reached": "Nicht erreicht ({reason})",
	"hist.offline": "Nicht erreichbar beim {state, select, on {Einschalten} off {Ausschalten} other {Schalten}} ({reason})",
	"hist.ov.absence_began": "niemand mehr da",
	"hist.ov.dawn": "Tagesanbruch",
	"hist.ov.early_off_time": "frühes Aus",
	"hist.ov.max_48h": "nach 48 Stunden",
	"hist.ov.switch_point": "nächster Schaltpunkt",
	"hist.override_dropped": "Handbetrieb verworfen, Gruppe wird nicht gesteuert",
	"hist.override_ended": "Handbetrieb beendet ({reason})",
	"hist.override_ended_plain": "Handbetrieb beendet",
	"hist.override_expired_offline": "Handbetrieb endete, während das Gerät offline war",
	"hist.pause_ended": "Pause beendet",
	"hist.presence.absent": "niemand da",
	"hist.presence.present": "jemand da",
	"hist.presence.unknown": "keine Daten",
	"hist.presence_changed": "Anwesenheit: {from} → {to}",
	"hist.reason.added": "neu in der Gruppe",
	"hist.reason.automation_on": "Automatik eingeschaltet",
	"hist.reason.back_online": "Gerät wieder da",
	"hist.reason.clear_override": "zurück zur Automatik",
	"hist.reason.config_saved": "Einstellungen gespeichert",
	"hist.reason.dawn": "Tagesanbruch",
	"hist.reason.direct": "direkter Befehl",
	"hist.reason.early_off_time": "frühes Aus",
	"hist.reason.echo_correction": "Korrektur nach Rückmeldung",
	"hist.reason.other": "anderer Grund",
	"hist.reason.pause_ended": "Pause beendet",
	"hist.reason.plan": "Zeitplan",
	"hist.reason.presence": "Anwesenheit",
	"hist.reason.reconcile": "Abgleich mit dem Plan",
	"hist.reason.release": "Abgabe",
	"hist.reason.restored": "Gruppe wiederhergestellt",
	"hist.reason.retry": "Wiederholung",
	"hist.reason.retry_dropped": "Wiederholung abgebrochen",
	"hist.reason.season_end": "Saison beendet",
	"hist.reason.temporary": "„Vorübergehend“",
	"hist.reason.temporary_ended": "„Vorübergehend“ beendet",
	"hist.reason.temporary_restore": "Zustand vor „Vorübergehend“",
	"hist.release": "Abgegeben",
	"hist.skip.away": "niemand da",
	"hist.skip.early_end": "frühes Ende der Untergruppe",
	"hist.skip.early_off_present": "früher aus, weil jemand da ist",
	"hist.skip.manual": "Handbetrieb",
	"hist.skip.missing": "Gerät fehlt",
	"hist.skip.not_controlled": "Gruppe wird gerade nicht gesteuert",
	"hist.skip.not_today": "heute kein Zeitfenster",
	"hist.skip.on_schedule": "schon im Plan",
	"hist.skip.other": "anderer Grund",
	"hist.skip.retry_obsolete": "Wiederholung überholt",
	"hist.skip.schedule": "Plan sieht etwas anderes vor",
	"hist.skip.send_obsolete": "vor dem Senden überholt",
	"hist.skip.temporary": "„Vorübergehend“ hat Vorrang",
	"hist.skip.window_excluded": "Zeitfenster gilt heute nicht",
	"hist.skipped": "{what, select, on {Einschalten} off {Ausschalten} other {Befehl}} übersprungen – {reason}",
	"hist.temporary_dropped_offline": "„Vorübergehend“ verworfen, Gerät war offline",
	"hist.temporary_ended": "„Vorübergehend“ beendet",
	"hist.unavailable": "Gerät nicht erreichbar",
	"hist.waiting_stagger": "Wartet auf seinen Platz in der Staffel",
	"history.all_groups": "Alle Gruppen",
	"history.config_only": "Nur Konfigurationsänderungen",
	"history.empty": "Noch nichts aufgezeichnet.",
	"history.filter": "Filter",
	"history.group": "Gruppe",
	"history.only_deviations": "Nur Abweichungen und Probleme",
	"history.unknown_user": "unbekannt",
	"legend.now": "jetzt {time}",
	"legend.soll": "Soll an",
	"light_profile.add": "Lampe hinzufügen …",
	"light_profile.add_point": "Punkt hinzufügen",
	"light_profile.both": "Farbe und Helligkeit",
	"light_profile.brightness": "Nur Helligkeit",
	"light_profile.brightness_pct": "Helligkeit (%)",
	"light_profile.color_only": "Nur Farbe",
	"light_profile.controls": "Gesteuerte Werte",
	"light_profile.fixed": "Fester Wert",
	"light_profile.help": "Ohne Lichtprofil schaltet die Automatik nur ein und aus. Sie ändert nur die ausgewählten Werte. Ein Punkt legt einen festen Wert fest, mehrere Punkte ergeben einen Verlauf mit minütlichen Updates.",
	"light_profile.none": "Nur ein/aus",
	"light_profile.point": "{percent} % der Dauer",
	"light_profile.remove": "Lichtprofil für {name} entfernen",
	"light_profile.remove_point": "Punkt „{point}“ entfernen",
	"light_profile.rgb": "Farbe",
	"light_profile.title": "Lichtprofile",
	"master.pause": "Alle pausieren",
	"master.pause_text": "Solange der Hauptschalter aus ist, schaltet keine Automatik. Direkte Befehle gehen weiter. Die Gruppen behalten ihre Einstellungen.",
	"master.paused": "pausiert",
	"master.resume": "Fortsetzen",
	"master.resume_text": "Alle gesteuerten Gruppen werden sofort mit ihrem Plan abgeglichen.",
	"master.running": "läuft",
	"master.title": "Automatik (alle Gruppen)",
	"names.none": "In diesem Umfang gibt es keine Namen zu löschen.",
	"names.reset_subgroup": "Namen dieser Untergruppe zurücksetzen …",
	"names.scope": "Welche Namen?",
	"names.scope_group": "Ganze Gruppe",
	"names.scope_main": "Nur Hauptgruppe (ohne Untergruppen)",
	"names.scope_member": "Einzelnes Gerät",
	"names.scope_subgroup": "Untergruppe {name}",
	"nav.groups": "Gruppen",
	"nav.history": "Verlauf",
	"nav.overview": "Übersicht",
	"nav.search": "Suche",
	"notice.conflict": "{device} steckt in zwei aktiven Gruppen.",
	"notice.count": "{n, plural, one {# Hinweis} other {# Hinweise}}",
	"notice.failed": "Schalten von {device} ist nach mehreren Versuchen fehlgeschlagen.",
	"notice.manual": "{device} wurde am Gerät oder außerhalb von Home Assistant geschaltet.",
	"notice.manual_automation": "{device} wurde von einer anderen Automation geschaltet.",
	"notice.missing": "{device} gibt es in Home Assistant nicht mehr (Gruppe {group}).",
	"notice.more": "{n, plural, one {# weiterer} other {# weitere}}",
	"notice.none": "Nichts zu melden.",
	"notice.offline": "{device} ist nicht erreichbar – wird beim Wiederkommen eingeschaltet.",
	"notice.source": "Eine Anwesenheitsquelle ist nicht erreichbar ({device}).",
	"notice.title": "Hinweise",
	"occasion.fasching": "Fasching / Karneval",
	"occasion.feier": "Feier",
	"occasion.fruehling": "Frühling",
	"occasion.ganzjaehrig": "Ganzjährig",
	"occasion.halloween": "Halloween",
	"occasion.herbst": "Herbst",
	"occasion.ostern": "Ostern",
	"occasion.sommer": "Sommer",
	"occasion.sonstiges": "Sonstiges",
	"occasion.weihnachten": "Weihnachten",
	"occasion.winter": "Winter",
	"overview.day_choice": "Tag wählen",
	"overview.device_note": "{device}: {note}",
	"overview.empty_text": "Lege eine Gruppe für deine Deko-Steckdosen und -Lampen an, sage, wann sie leuchten, und die Gruppe erledigt den Rest.",
	"overview.empty_title": "Noch keine Deko-Gruppe",
	"overview.group_plan": "Zeitplan für {name} am {day}",
	"overview.hold": "{reason, select, master_off {Automatik aller Gruppen aus} paused_until {Automatik pausiert bis {until}} off_season {Außerhalb der Saison} subgroup_paused {Automatik der Untergruppe aus} other {Automatik aus}}. Hier geht nur an oder aus, ohne Endzeit.",
	"overview.master_off": "Die Automatik ist pausiert: Es wird nichts automatisch geschaltet.",
	"overview.no_devices": "In dieser Gruppe sind noch keine Geräte.",
	"overview.offline": "{device} ist offline.",
	"overview.only_noteworthy": "Nur Auffälliges",
	"overview.part_manual": "Von Hand geschaltet.",
	"overview.pick_day": "Datum wählen",
	"overview.plan_loading": "Zeitplan wird geladen …",
	"overview.plan_retry": "Zeitplan konnte nicht geladen werden – erneut versuchen",
	"overview.presence_effect": "Die Anwesenheitsregel beeinflusst Schaltungen an diesem Tag.",
	"overview.presence_future": "Anwesenheit kann Schaltungen ändern. Die Wirkung für diesen Tag steht noch nicht fest.",
	"overview.presence_no_effect": "Für diesen Tag ist bisher keine Wirkung der Anwesenheitsregel erkennbar.",
	"overview.presence_off": "{time} · {device}: Ausschaltbefehl wegen der Anwesenheitsregel.",
	"overview.presence_on": "{time} · {device}: Einschaltbefehl wegen der Anwesenheitsregel.",
	"overview.presence_skipped": "{time} · {device}: Schaltung wegen der Anwesenheitsregel ausgelassen.",
	"overview.sub_past": "{date} · Rückblick",
	"overview.sub_plan": "{date} · nur Planung",
	"overview.sub_today": "{date} · heute",
	"overview.temp_all": "Vorübergehend {state, select, on {an} other {aus}}: Automatik überschrieben bis {until}.",
	"overview.temp_part": "{name} vorübergehend {state, select, on {an} other {aus}}: Automatik überschrieben bis {until}.",
	"overview.temp_some": "{n, plural, one {# Gerät} other {# Geräte}} vorübergehend {state, select, on {an} other {aus}}: Automatik dafür überschrieben bis {until}.",
	"overview.today": "Heute",
	"overview.tomorrow": "Morgen",
	"overview.yesterday": "Gestern",
	"panel.admin_only": "Der Deko-Zeitplan ist nur für Administratoren.",
	"panel.error": "Die Daten konnten nicht geladen werden.",
	"panel.menu": "Seitenleiste öffnen",
	"panel.retry": "Erneut versuchen",
	"panel.title": "Deko",
	"pattern.and": "und",
	"pattern.between": "zwischen",
	"pattern.fixed": "Fest",
	"pattern.interval": "Abstand",
	"pattern.jitter": "Zufallsversatz der Startzeit ±",
	"pattern.like_on": "wie Ein",
	"pattern.off_like_on": "Ausschalten wie Einschalten",
	"pattern.random": "Zufällige Reihenfolge",
	"pattern.random_interval": "Zufällig",
	"pattern.reverse": "Beim Ausschalten Reihenfolge umkehren",
	"pattern.sequential": "Nacheinander",
	"pattern.simultaneous": "Gleichzeitig",
	"presence.absent_after": "Abwesend nach folgender Zeit ohne Erkennung",
	"presence.add_helper": "Helfer",
	"presence.add_motion": "Bewegungs-/Präsenzmelder",
	"presence.add_tracker": "Person / Tracker",
	"presence.bedroom_hint": "Reine Bewegungsmelder sehen Schlafende nicht – in Schlafräumen eine Person oder einen mmWave-Präsenzmelder nehmen.",
	"presence.change": "Entität auswählen: {name}",
	"presence.choose": "Wählen\xA0…",
	"presence.early_off_at": "Früher-aus-Zeit",
	"presence.early_off_when_present": "Früher aus, wenn jemand da ist",
	"presence.early_off_when_present_hint": "Ab der gewählten Uhrzeit: jemand da → aus; niemand da → bleibt an bis zum normalen Ende.",
	"presence.kind_helper": "Helfer",
	"presence.kind_motion": "Bewegungs-/Präsenzmelder",
	"presence.kind_tracker": "Person / Tracker",
	"presence.more": "{n, plural, one {# weiterer Treffer} other {# weitere Treffer}}: Suche eingrenzen.",
	"presence.need_source": "Mindestens eine Quelle nötig, sonst lässt sich das nicht speichern.",
	"presence.none": "Spielt keine Rolle",
	"presence.none_hint": "Nur der Zeitplan zählt.",
	"presence.none_summary": "Spielt keine Rolle",
	"presence.only_when_present": "Nur wenn jemand da ist",
	"presence.only_when_present_hint": "Niemand da → aus; jemand kommt zurück → wieder an.",
	"presence.present_when": "Gilt als „da“, wenn",
	"presence.remove_source_of": "Quelle {name} entfernen",
	"presence.rule": "Regel",
	"presence.search": "Name oder Entität suchen",
	"presence.sources": "Quellen (eine reicht)",
	"presence.tracker_note": "Gilt als abwesend, wenn seit mindestens 10\xA0min nicht zu Hause.",
	"presence.when_off": "aus",
	"presence.when_on": "an",
	"reason.away": "Aus – niemand da (Fenster bis {until})",
	"reason.early_end": "Aus – Untergruppe früher aus (Fenster bis {until})",
	"reason.early_off_present": "Aus – jemand da, nach der Früher-aus-Zeit (Fenster bis {until})",
	"reason.manual": "{state, select, on {An} off {Aus} other {–}} – {source, select, user {von Hand geschaltet (in Home Assistant)} automation {durch eine Automation geschaltet (zählt als Handbetrieb)} other {am Gerät oder außerhalb von HA geschaltet}} seit {since}, gilt bis {until}",
	"reason.missing": "Fehlt – {entity} gibt es in Home Assistant nicht mehr",
	"reason.not_controlled.master_off": "Nicht gesteuert – Hauptschalter aus (Automatik aller Gruppen pausiert)",
	"reason.not_controlled.off_season": "Nicht gesteuert – außerhalb der Saison (nächster Beginn {until})",
	"reason.not_controlled.paused": "Nicht gesteuert – Automatik der Gruppe pausiert",
	"reason.not_controlled.paused_until": "Nicht gesteuert – pausiert bis {until}",
	"reason.not_controlled.subgroup_paused": "Nicht gesteuert – Automatik der Untergruppe pausiert",
	"reason.not_today": "Aus – heute kein Zeitfenster",
	"reason.on_schedule": "An – Zeitfenster bis {until}",
	"reason.presence_unclear": "Anwesenheit unklar – Zeitplan gilt",
	"reason.schedule": "Aus – außerhalb der Zeitfenster",
	"reason.temporary": "{state, select, on {An} off {Aus} other {–}} – vorübergehend bis {until}",
	"reason.unknown": "Unbekannter Grund ({code})",
	"reason.window_excluded": "Aus – dieses Zeitfenster ist für die Untergruppe abgewählt",
	"release.archive_mode": "Archivieren mit oder ohne Geräte",
	"release.do_archive": "Archivieren",
	"release.do_delete": "Löschen",
	"release.do_remove-member": "Entfernen",
	"release.res_already_off": "war schon aus",
	"release.res_not_reached": "nicht erreicht",
	"release.res_sent": "aus bestätigt",
	"release.result": "Ergebnis je Gerät",
	"release.text_archive": "Die Gruppe {name} schaltet nicht mehr und gibt ihre Geräte frei.",
	"release.text_delete": "Die Gruppe {name} wird endgültig gelöscht.",
	"release.text_remove-member": "{name} wird aus dieser Gruppe freigegeben.",
	"release.title_archive": "{name} archivieren",
	"release.title_delete": "{name} löschen",
	"release.title_remove-member": "{name} entfernen",
	"release.turn_off": "Jetzt ausschalten",
	"release.turn_off_hint": "Ein einmaliger Befehl an die erreichbaren Geräte; später wird nichts nachgeholt.",
	"release.with_devices": "Mit Geräten",
	"release.with_devices_hint": "Geräteliste und Deko-Namen bleiben gespeichert.",
	"release.without_devices": "Ohne Geräte",
	"release.without_devices_hint": "Nur die Einstellungen bleiben.",
	"replace.btn": "Ersetzen …",
	"replace.btn_of": "{name} ersetzen",
	"replace.busy": "Steckt schon in einer aktiven Gruppe – dort zuerst entfernen.",
	"replace.do": "Dadurch ersetzen",
	"replace.hint": "Das neue Gerät übernimmt Deko-Name, Untergruppe und Position. Es darf in keiner anderen aktiven Gruppe stecken.",
	"replace.self": "Bisheriges Gerät",
	"replace.title": "{name} ersetzen",
	"search.active": "Aktive Gruppe",
	"search.also_archive": "Auch im Archiv: {group}",
	"search.archive": "Nur im Archiv",
	"search.assign_text": "In welche Gruppe soll {device}?",
	"search.blocked_by_groups": "Gesperrt: ein Mitglied dieser HA-Gruppe steckt in einer anderen Gruppe.",
	"search.free": "Nicht zugeordnet",
	"search.hint": "Deko- und HA-Namen, Bereiche – auch frühere.",
	"search.none": "Nichts gefunden.",
	"search.only_archive": "Nur im Archiv: {group}",
	"search.placeholder": "Geräte suchen",
	"search.short": "Gerät suchen",
	"search.title": "Gerät suchen",
	"search.to_group": "Zu Gruppe\xA0…",
	"season.devices_on": "{n, plural, one {# Gerät ist an} other {# Geräte sind an}}",
	"season.end": "Saison beenden",
	"season.end_effect": "Pausiert die Automatik und löscht die Deko-Namen der gewählten Gruppen.",
	"season.end_title": "Saison beenden: {occasion}",
	"season.has_own_season": "Hat einen eigenen Saisonzeitraum und ruht ohnehin ab {date} von selbst – Beenden schaltet die Automatik aus, sie startet dann nächstes Jahr nicht von selbst.",
	"season.none": "Keine passenden Gruppen.",
	"season.paused_hold": "Pausierte Gruppen belegen ihre Geräte weiter. Zum Freigeben die Gruppe archivieren.",
	"season.start": "Saison starten",
	"season.start_effect": "Schaltet die Automatik wieder ein und gleicht mit dem Plan ab. Danach die Deko-Namen eintragen.",
	"season.start_title": "Saison starten: {occasion}",
	"settings.changes": "{n, plural, one {# Änderung} other {# Änderungen}}",
	"settings.dawn": "Tagesanbruch-Regel",
	"settings.dawn_hint": "Von Hand außerhalb aller Fenster eingeschaltete Geräte gehen bei Sonnenaufgang +30\xA0min aus.",
	"settings.docs": "Dokumentation",
	"settings.echo": "Echo-Fenster",
	"settings.echo_hint": "So lange nach einem eigenen Schaltbefehl gilt eine passende Rückmeldung des Geräts als Bestätigung und nicht als Schalten von Hand. Bei trägen Geräten höher stellen.",
	"settings.group_removed": "gelöschte Gruppe",
	"settings.history_days": "Verlauf (Tage)",
	"settings.history_days_hint": "So lange bleiben Schaltungen und Änderungen im Verlauf. Ältere Einträge werden gelöscht.",
	"settings.no_changes": "keine Änderung",
	"settings.restore": "Diesen Stand wiederherstellen",
	"settings.restore_affects": "Schaltet sofort: {devices}",
	"settings.restore_affects_none": "Kein Gerät schaltet sofort.",
	"settings.restore_errors": "Dieser Stand lässt sich nicht wiederherstellen:",
	"settings.restore_removes": "Gruppen, die dabei gelöscht werden:",
	"settings.restore_runtime": "Pausen, Handbetrieb und „Vorübergehend“ werden nie zurückgespielt.",
	"settings.restore_skipped": "Übersprungen (archiviert – über das Archiv wiederherstellen):",
	"settings.restore_stale": "Die Konfiguration wurde inzwischen geändert – Vorschau aktualisiert.",
	"settings.restore_text": "Stand vom {time} wiederherstellen: {summary}",
	"settings.settle": "Beruhigungszeit nach Start",
	"settings.settle_hint": "Wartezeit nach einem Neustart von Home Assistant, damit sich alle Geräte melden können. Danach gleicht die Automatik mit dem Plan ab.",
	"settings.state_off": "aus",
	"settings.state_on": "an",
	"settings.title": "Einstellungen",
	"settings.tour": "Einführung und Rundgang",
	"settings.undo": "Änderungen rückgängig",
	"settings.undo_empty": "Keine früheren Stände.",
	"status.away": "Aus – niemand da",
	"status.early_off": "Früher aus – jemand da",
	"status.manual_off": "Von Hand (aus)",
	"status.manual_on": "Von Hand (an)",
	"status.no_devices": "Keine Geräte",
	"status.not_today": "Heute kein Fenster",
	"status.off_schedule": "Aus",
	"status.off_season": "Außerhalb der Saison",
	"status.on_schedule": "An",
	"status.partly_manual": "Teils von Hand",
	"status.paused": "Pausiert",
	"status.problem": "Störung",
	"status.switching": "Schaltet gerade",
	"status.temporary": "Vorübergehend",
	"template.all_night": "Ganze Nacht",
	"template.apply": "Vorlage übernehmen",
	"template.ask_text": "{n, plural, one {Die Zeitfenster werden ersetzt. Diese Einstellung einer Untergruppe fällt weg:} other {Die Zeitfenster werden ersetzt. Diese # Einstellungen von Untergruppen fallen weg:}}",
	"template.ask_title": "Vorlage {name} übernehmen?",
	"template.ask_undo": "Bis zum Speichern lässt sich das rückgängig machen.",
	"template.custom": "Eigene",
	"template.early_before": "{n}\xA0min vor Gruppenende",
	"template.evening": "Abends",
	"template.loss_early": "{subgroup}: früher aus im Fenster {window} ({what})",
	"template.loss_excluded": "{subgroup}: Fenster {window} abgewählt",
	"template.morning_evening": "Früh und abends",
	"timed.custom": "Andere …",
	"timed.date": "Datum",
	"timed.do_temporary": "Festlegen",
	"timed.ends_at": "Endet am {when}",
	"timed.for": "Für",
	"timed.off": "Aus",
	"timed.on": "An",
	"timed.problem_duration_invalid": "Bitte eine Dauer wählen.",
	"timed.problem_too_far": "Das liegt zu weit in der Zukunft.",
	"timed.problem_until_in_past": "Dieser Zeitpunkt liegt in der Vergangenheit.",
	"timed.problem_until_missing": "Bitte Datum und Uhrzeit wählen.",
	"timed.state": "Schalten",
	"timed.temporary_btn": "Vorübergehend an/aus …",
	"timed.temporary_note": "Danach gilt wieder der Plan (bzw. der vorige Zustand, wenn die Gruppe nicht gesteuert wird). Schaltet jemand am Gerät von Hand, endet es für dieses Gerät.",
	"timed.temporary_title": "Vorübergehend: {name}",
	"timed.time": "Uhrzeit",
	"timed.until": "Oder bis zu einem Zeitpunkt",
	"timed.until_pick": "Bis Datum und Uhrzeit",
	"toast.added": "Gerät hinzugefügt",
	"toast.archived": "Gruppe archiviert",
	"toast.cleared": "Zurück zur Automatik",
	"toast.created": "Gruppe angelegt",
	"toast.deleted": "Gruppe gelöscht",
	"toast.device_added_draft": "Hinzugefügt – zum Übernehmen speichern",
	"toast.duplicated": "Gruppe dupliziert",
	"toast.master_off": "Automatik pausiert",
	"toast.master_on": "Automatik fortgesetzt",
	"toast.moved": "Gerät verschoben",
	"toast.names_reset": "Deko-Namen gelöscht",
	"toast.removed": "Gerät entfernt",
	"toast.replaced": "Gerät ersetzt",
	"toast.restored": "Gruppe wiederhergestellt",
	"toast.restored_config": "Stand wiederhergestellt",
	"toast.saved": "Gespeichert",
	"toast.season_ended": "Saison beendet",
	"toast.season_started": "Saison gestartet",
	"toast.switched_off": "Ausgeschaltet",
	"toast.switched_on": "Eingeschaltet",
	"toast.template_applied": "Vorlage übernommen – die Fenster wurden ersetzt.",
	"toast.template_saved": "Vorlage gespeichert",
	"toast.temporary": "„Vorübergehend“ gesetzt",
	"tour.choose": "Rundgang?",
	"tour.demo_banner": "Vorführmodus – nichts wird gespeichert oder geschaltet",
	"tour.demo_note": "Vorführmodus: Es wurde nichts geändert.",
	"tour.done": "Fertig",
	"tour.end": "Beenden",
	"tour.idea1": "Deko kommt und geht, deine Einstellungen bleiben.",
	"tour.idea1_title": "Deko kommt und geht",
	"tour.idea2": "Du sagst, wann welche Deko leuchtet – die Gruppe erledigt den Rest, auch nach Neustart oder Funkausfall.",
	"tour.idea2_title": "Du sagst, wann",
	"tour.idea3": "Leuchtet etwas nicht, steht direkt daneben, warum.",
	"tour.idea3_title": "Immer ein Grund",
	"tour.later": "Später",
	"tour.long": "Ausführlicher Rundgang (14 Schritte)",
	"tour.s_archive": "Archivierte Gruppen schalten nie und geben ihre Geräte frei.",
	"tour.s_archive_title": "Das Archiv",
	"tour.s_automation": "Ausschalten pausiert die Gruppe. Direkte Befehle gehen weiter.",
	"tour.s_automation_title": "Automatik einer Gruppe",
	"tour.s_dashboard": "Für andere im Haus reicht ein normales Dashboard mit den Gruppen-Schaltern und dem Status – ohne Admin-Rechte.",
	"tour.s_dashboard_title": "Dashboards",
	"tour.s_editor": "Unter „Wann“ kannst du für jede Lampe im Zeitfenster Farbe und Helligkeit festlegen – konstant oder als Verlauf.",
	"tour.s_editor_title": "Der Gruppen-Editor",
	"tour.s_groups": "Hier schaltest du die Automatik jeder Gruppe an oder aus. Tippe auf den Namen, um die Gruppe zu bearbeiten.",
	"tour.s_groups_title": "Gruppen",
	"tour.s_help": "Mit diesem Knopf rufst du die Einführung jederzeit wieder auf.",
	"tour.s_help_title": "Hilfe",
	"tour.s_history": "Alles, was die Gruppen entschieden haben, auch übersprungene Schaltungen.",
	"tour.s_history_title": "Verlauf",
	"tour.s_manual": "Schaltet jemand ein Gerät von Hand, respektiert die Gruppe das bis zum nächsten Schaltpunkt dieses Geräts.",
	"tour.s_manual_title": "Handbetrieb",
	"tour.s_names": "Gib jeder Steckdose einen temporären Namen wie „Fenstersterne“. Im Editor lassen sie sich je Gruppe zurücksetzen.",
	"tour.s_names_title": "Deko-Namen",
	"tour.s_overview": "Hier siehst du pro Gruppe einen Zeitplan und die wichtigsten Hinweise.",
	"tour.s_overview_title": "Die Übersicht",
	"tour.s_search": "Finde ein Gerät und sieh, wohin es gehört.",
	"tour.s_search_title": "Suche",
	"tour.s_season": "Am Ende von Weihnachten die Saison beenden: Die Automatiken pausieren, die Deko-Namen werden gelöscht. Nächstes Jahr wieder starten.",
	"tour.s_season_title": "Saison beenden und starten",
	"tour.s_statusline": "Auffälligkeiten zeigen dir zum Beispiel, welche Geräte nicht erreichbar sind.",
	"tour.s_statusline_title": "Die Statuszeile",
	"tour.s_temporary": "Dieser Schalter schaltet die Gruppe für eine Zeit oder bis zu einer Uhrzeit an oder aus; danach gilt wieder der Plan. Ist die Automatik aus, schaltet er nur ein und aus.",
	"tour.s_temporary_title": "Vorübergehend an oder aus",
	"tour.s_timebar": "Die Leiste zeigt die geplanten Einschaltzeiten der Gruppe.",
	"tour.s_timebar_title": "Die 24-Stunden-Leiste",
	"tour.short": "Kurzer Rundgang (5 Schritte)",
	"tour.step": "Schritt {n} von {total}",
	"tour.title": "Einführung",
	"winskip.other": "anderer Grund",
	"winskip.out_of_season": "außerhalb der Saison",
	"winskip.sun_event_missing": "das nötige Sonnenereignis findet an diesem Tag nicht statt",
	"winskip.weekday": "nicht an diesem Wochentag",
	"winskip.window_empty": "Ende liegt nicht nach dem Beginn",
	"winskip.window_invalid": "Grenzen widersprechen sich",
	"winskip.window_too_long": "Fenster wäre länger als 24 Stunden"
}, hi = /* @__PURE__ */ t({ default: () => gi }), gi = {
	"archive.auto_on": "Switch the automation on right away",
	"archive.blocked_note": "{n, plural, one {Resolve # conflict first.} other {Resolve # conflicts first.}}",
	"archive.conflict_in": "{device} is in {group}",
	"archive.conflict_via": "(via {device})",
	"archive.conflicts_title": "{n, plural, one {Blocked: # device is already in an active group} other {Blocked: # devices are already in active groups}}",
	"archive.devices": "{n, plural, one {# device} other {# devices}}",
	"archive.empty": "The archive is empty.",
	"archive.keep": "Keep",
	"archive.missing_title": "{n, plural, one {# device no longer exists in Home Assistant} other {# devices no longer exist in Home Assistant}}",
	"archive.move_here": "Move here",
	"archive.move_marked": "Will be moved here on restore (removed there without switching off).",
	"archive.preview_none": "Nothing switches right away.",
	"archive.preview_off": "Nothing switches – the automation stays off until you switch it on.",
	"archive.preview_title": "Switches right away:",
	"archive.remove": "Remove",
	"archive.remove_there": "Remove there",
	"archive.restore": "Restore",
	"archive.restore_note": "Old pauses, manual overrides and temporary commands are never revived.",
	"archive.restore_title": "Restore {name}",
	"archive.since": "since {date}",
	"archive.title": "Archive ({n})",
	"archive.will_keep": "Stays in the group and shows as missing.",
	"archive.will_remove": "Will be removed after restoring.",
	"archive.will_replace": "Will be replaced by {name} after restoring.",
	"chain.controlled": "Group is controlled (switch, automation, pause, season)",
	"chain.early_end": "Subgroup early end not reached",
	"chain.exists": "Device exists in Home Assistant",
	"chain.manual": "No manual operation",
	"chain.on": "Otherwise on",
	"chain.presence": "Presence allows it",
	"chain.temporary": "No temporary command",
	"chain.window": "Inside a time window",
	"check.duplicate_id": "An ID is used more than once.",
	"check.early_end_later_than_group": "A subgroup must not end later than the group.",
	"check.early_off_never_effective": "“Off earlier” is never inside a time window and therefore never applies.",
	"check.early_off_without_time": "“Off earlier when someone is home” needs a time.",
	"check.end_before_start": "The season ends before it starts.",
	"check.group_archived": "The group is archived.",
	"check.invalid": "Invalid setting.",
	"check.invalid_anchor": "The reference date in the season is invalid.",
	"check.invalid_day": "This month does not have that day (season).",
	"check.invalid_entity": "Only switches and lights can be decoration devices.",
	"check.invalid_id": "Invalid group id.",
	"check.invalid_interval": "The interval between switching steps is invalid (applies to on and off).",
	"check.invalid_month": "The month in the season is invalid.",
	"check.invalid_time": "Enter times without a time zone.",
	"check.invalid_weekdays": "Please choose at least one weekday.",
	"check.light_profile_needs_light": "Light profiles are only available for lights.",
	"check.light_profile_unknown_member": "The light profile refers to an unknown device.",
	"check.longer_than_a_year": "The season is longer than a year.",
	"check.member_conflict": "A device is already in another active group.",
	"check.negative_jitter": "The random deviation must not be negative.",
	"check.not_before_after_not_after": "“Not before” is after “not after”.",
	"check.offset_too_large": "The day offset in the season is too large.",
	"check.other": "Invalid setting.",
	"check.out_of_range": "A number is outside the allowed range.",
	"check.own_entity": "Switches of Decor Scheduler itself cannot be decoration devices.",
	"check.presence_without_source": "The presence rule needs a source.",
	"check.schema": "Invalid input.",
	"check.stale_revision": "The configuration was changed meanwhile. Please reload.",
	"check.unknown_subgroup": "A device refers to a subgroup that does not exist.",
	"check.unknown_window": "A subgroup refers to a time window that does not exist.",
	"check.window_never_valid": "This time window is skipped on every day (the end is never after the start).",
	"common.back": "Back",
	"common.cancel": "Cancel",
	"common.close": "Close",
	"common.loading": "Loading\xA0…",
	"common.minus1": "1 less",
	"common.minus30s": "30 seconds less",
	"common.minus5": "5 minutes less",
	"common.next": "Next",
	"common.plus1": "1 more",
	"common.plus30s": "30 seconds more",
	"common.plus5": "5 minutes more",
	"common.undo": "Undo",
	"create.do": "Create group",
	"create.template": "Template",
	"date.advent_1": "1st Advent",
	"date.day": "Day",
	"date.days": "days",
	"date.easter_sunday": "Easter Sunday",
	"date.fixed": "Fixed date",
	"date.month": "Month",
	"device.actions": "Actions",
	"device.chain": "Decision chain now",
	"device.clear": "Back to automation",
	"device.control": "Control: {value}",
	"device.controlled": "the group is controlled",
	"device.events": "Events on {date}",
	"device.in_archive": "Only in the archive: {group}",
	"device.missing_hint": "This device no longer exists in Home Assistant. Replace it with a new one (name, subgroup and position are kept) or remove it.",
	"device.no_events": "No events on this day.",
	"device.open": "Open details of {name}",
	"device.remove": "Remove from group",
	"device.turn_off": "Turn off now",
	"device.turn_on": "Turn on now",
	"device.unassigned": "This device is not in an active group.",
	"device.week": "Last 7 days",
	"discard.leave": "Discard",
	"discard.stay": "Keep editing",
	"discard.text": "Your changes in this group are not saved yet.",
	"discard.title": "Discard changes?",
	"edge.clock": "Time",
	"edge.not_after": "Not after",
	"edge.not_before": "Not before",
	"edge.sunrise": "Sunrise",
	"edge.sunset": "Sunset",
	"edge.time": "Clock time",
	"editor.add": "Add",
	"editor.add_devices": "Devices",
	"editor.add_subgroup": "Subgroup",
	"editor.add_window": "Time window",
	"editor.advanced": "Show advanced settings",
	"editor.already_here": "already here",
	"editor.as_text": "Show as text",
	"editor.clear_all": "All back to automation",
	"editor.computed": "= {start}–{end} today",
	"editor.decor_name": "Decoration name",
	"editor.device_missing": "does not exist in Home Assistant",
	"editor.devices": "Devices ({n})",
	"editor.devices_n": "{n, plural, one {# device} other {# devices}}",
	"editor.discard": "Discard",
	"editor.early_at": "At a time or sun time",
	"editor.early_before_end": "Minutes before the group ends",
	"editor.early_end": "Ends early",
	"editor.early_none": "No",
	"editor.end": "End",
	"editor.end_next_day": "Ends the next day",
	"editor.errors": "{n, plural, one {# problem} other {# problems}} – cannot save yet",
	"editor.help_devices": "The sockets and lights of this group. Decoration name = temporary name for this season (the Home Assistant name stays). A device can only be in one active group – “move here” takes it over. “Replace” swaps a broken socket and keeps name, subgroup and position.",
	"editor.help_how": "How the devices switch at the start and end of a window: all at once, one after another, or in random order with pauses. Helpful for weak radio networks.",
	"editor.help_of": "Help: {name}",
	"editor.help_presence": "Presence is optional: only when someone is home, or end early when someone is home. If no presence data is available, the plain schedule applies.",
	"editor.help_preview": "What the group will do today, tomorrow or in the next 7 days with the current (also unsaved) settings.",
	"editor.help_subgroups": "Parts of the group with their own rules: deselect windows, end earlier, own presence. Assign the devices above under “Devices”. The schedule switches a subgroup on only within the group's windows.",
	"editor.help_when": "Time windows in which the decoration is on: fixed time or sunrise/sunset ± minutes, optionally only on some weekdays. Templates replace all windows. The season limits the whole group to a date range each year.",
	"editor.how": "How",
	"editor.impact": "{n, plural, one {On saving, # device is compared with the plan right away} other {On saving, # devices are compared with the plan right away}}",
	"editor.main_part": "Main group",
	"editor.move_down": "Move down",
	"editor.move_here": "Move here",
	"editor.move_up": "Move up",
	"editor.name": "Name",
	"editor.names_reset": "Reset decoration names\xA0…",
	"editor.names_reset_do": "Delete names",
	"editor.names_reset_text": "{n, plural, one {# name} other {# names}} will be deleted. Nothing is switched.",
	"editor.no_devices": "No devices yet",
	"editor.not_found": "This group does not exist.",
	"editor.occasion": "Occasion",
	"editor.off": "Off",
	"editor.on": "On",
	"editor.presence": "Presence",
	"editor.presence_inherit": "Like the group",
	"editor.presence_none": "None",
	"editor.presence_own": "Its own",
	"editor.preview": "Day preview",
	"editor.preview_day_none": "Nothing planned.",
	"editor.preview_none": "Nothing planned today",
	"editor.preview_sticky": "Today: on {on} · off {off}",
	"editor.preview_today": "Today",
	"editor.preview_tomorrow": "Tomorrow",
	"editor.preview_week": "7 days",
	"editor.pv_off": "{what} off",
	"editor.pv_on": "{what} on",
	"editor.reload": "Reload",
	"editor.remote_changed": "This group was changed elsewhere. Your edits are not saved yet.",
	"editor.remove_device": "Remove {name}",
	"editor.remove_subgroup_of": "Remove subgroup {name}",
	"editor.remove_window": "Remove window",
	"editor.save": "Save",
	"editor.save_bar": "Save",
	"editor.season": "Only in a period of the year",
	"editor.season_from": "From (inclusive)",
	"editor.season_hint": "Repeats every year by itself.",
	"editor.season_on": "season",
	"editor.season_suggest": "Use the suggestion for this occasion",
	"editor.season_title": "Period of the year",
	"editor.season_to": "Until (inclusive)",
	"editor.start": "Start",
	"editor.sub_assign": "Assign devices",
	"editor.sub_assign_hint": "No devices yet. Assign them above under “Devices”: choose the subgroup for each device.",
	"editor.sub_auto_hint": "Off: the automation no longer switches any device of this subgroup, not even on the main group's schedule. Switching by hand still works.",
	"editor.sub_auto_now": "Takes effect right away, without saving.",
	"editor.sub_auto_on": "Switch devices on and off automatically",
	"editor.sub_auto_unsaved": "Available once the subgroup is saved.",
	"editor.sub_general": "Name and devices",
	"editor.sub_no_rules": "no rules of its own",
	"editor.sub_rules_hint": "Off: this subgroup's own rules (windows, early end, presence) are ignored; its devices switch exactly like the main group. The rules stay saved.",
	"editor.sub_rules_ignored": "Rules ignored",
	"editor.sub_rules_on": "Apply its own rules",
	"editor.sub_without": "without {windows}",
	"editor.subgroup": "Subgroup",
	"editor.subgroup_name": "Name of the subgroup",
	"editor.subgroup_presence": "Presence of the subgroup",
	"editor.subgroup_unnamed": "Subgroup",
	"editor.subgroup_windows": "Windows used by this subgroup",
	"editor.subgroups": "Subgroups ({n})",
	"editor.subgroups_empty_short": "None – everything switches together",
	"editor.subgroups_explain": "Subgroups switch with the group and can only restrict – for example end earlier or have their own presence.",
	"editor.templates": "Templates",
	"editor.unnamed": "Unnamed group",
	"editor.unsaved": "Unsaved changes",
	"editor.weekdays": "Weekdays",
	"editor.when": "When",
	"editor.when_none": "No time window yet",
	"editor.window_name": "Name of the window",
	"editor.window_skipped": "Window is skipped today ({reason})",
	"editor.window_unnamed": "Window",
	"error.device_conflict": "A device is already in another active group.",
	"error.duration_or_until": "Please give exactly one: duration or time.",
	"error.entity_required": "Please choose a device.",
	"error.error": "Something went wrong.",
	"error.group_archived": "An archived group cannot be edited. Restore it first.",
	"error.group_or_config": "Internal error: group or draft missing.",
	"error.invalid_config": "The settings are invalid.",
	"error.invalid_group": "The group is invalid.",
	"error.no_dawn": "There is no dawn today (no sunrise).",
	"error.not_loaded": "Decor Scheduler is not loaded.",
	"error.revision_required": "Internal error: state missing. Please reload.",
	"error.same_group": "The device is already in this group.",
	"error.stale_revision": "This was changed in the meantime. Reload and try again.",
	"error.unauthorized": "Only administrators may do this.",
	"error.unknown_group": "This group no longer exists. Please reload.",
	"error.unknown_history": "This saved state no longer exists.",
	"error.unknown_member": "This device is no longer part of the group. Please reload.",
	"error.unknown_subgroup": "This subgroup no longer exists. Please reload.",
	"error.unknown_template": "This template no longer exists.",
	"error.until_in_past": "The time is in the past.",
	"exec.failed": "failed",
	"exec.pending": "waiting for confirmation",
	"exec.unavailable": "not reachable",
	"group.archive": "Archive",
	"group.automation": "Automation",
	"group.automation_of": "Automation of {name}",
	"group.automation_off": "off",
	"group.automation_on": "on",
	"group.automation_paused": "paused",
	"group.by_hand": "switch by hand",
	"group.copy_name": "{name} (copy)",
	"group.count_on": "{on} of {total} on",
	"group.delete": "Delete",
	"group.duplicate": "Duplicate",
	"group.manual_of": "Switch {name} on or off by hand",
	"group.more": "More actions for {name}",
	"group.next": "Next switch: {when}",
	"group.next_none": "No switching planned",
	"group.now": "{state, select, on {On now} other {Off now}}",
	"group.open": "Open group {name}",
	"group.save_template": "Save as template",
	"group.unreachable": "{n} not reachable",
	"groups.count": "{n, plural, one {# group} other {# groups}}",
	"groups.new": "Group",
	"groups.subtitle": "{groups, plural, one {# active group} other {# active groups}} · {occasions, plural, one {# occasion} other {# occasions}}",
	"hist.action.baseline": "initial state",
	"hist.action.config_apply": "configuration applied",
	"hist.action.entity_renamed": "device renamed in Home Assistant",
	"hist.action.group_archive": "group archived",
	"hist.action.group_create": "group created",
	"hist.action.group_delete": "group deleted",
	"hist.action.group_duplicate": "group duplicated",
	"hist.action.group_restore": "group restored",
	"hist.action.group_update": "group edited",
	"hist.action.member_add": "device added",
	"hist.action.member_move": "device moved",
	"hist.action.member_remove": "device removed",
	"hist.action.member_reorder": "order changed",
	"hist.action.member_replace": "device replaced",
	"hist.action.member_set": "device edited",
	"hist.action.names_reset": "decoration names reset",
	"hist.action.other": "change",
	"hist.action.restore": "earlier state restored",
	"hist.action.season_end": "season ended",
	"hist.action.season_start": "season started",
	"hist.action.settings": "settings changed",
	"hist.back_online": "Device reachable again",
	"hist.command": "Switched {state, select, on {on} off {off} other {?}} ({reason})",
	"hist.config": "Configuration changed: {action}",
	"hist.debounce": "Device reports {state, select, on {on} off {off} other {a change}} – waiting briefly to see whether it stays",
	"hist.external_ignored": "Outside switching ignored, group is not controlled ({source, select, user {user} automation {automation} other {at the device or outside HA}})",
	"hist.failed": "{state, select, on {Switching on} off {Switching off} other {Switching}} failed",
	"hist.ha_start": "Home Assistant started",
	"hist.ha_stop": "Home Assistant stopped",
	"hist.history_gap_offline": "Home Assistant was off – missed switching is caught up",
	"hist.history_gap_unknown": "Home Assistant ended unexpectedly – downtime unknown, missed switching is caught up",
	"hist.manual_detected": "Switched {state, select, on {on} off {off} other {?}} from outside ({source, select, user {by a user} automation {by an automation} other {at the device or outside Home Assistant}}) – manual operation",
	"hist.member_conflict": "Device in two groups",
	"hist.not_reached": "Not reached ({reason})",
	"hist.offline": "Not reachable when {state, select, on {switching on} off {switching off} other {switching}} ({reason})",
	"hist.ov.absence_began": "nobody home any more",
	"hist.ov.dawn": "dawn",
	"hist.ov.early_off_time": "early off",
	"hist.ov.max_48h": "after 48 hours",
	"hist.ov.switch_point": "next switching point",
	"hist.override_dropped": "Manual operation dropped, group is not controlled",
	"hist.override_ended": "Manual operation ended ({reason})",
	"hist.override_ended_plain": "Manual operation ended",
	"hist.override_expired_offline": "Manual operation ended while the device was offline",
	"hist.pause_ended": "Pause ended",
	"hist.presence.absent": "nobody home",
	"hist.presence.present": "someone home",
	"hist.presence.unknown": "no data",
	"hist.presence_changed": "Presence: {from} → {to}",
	"hist.reason.added": "new in the group",
	"hist.reason.automation_on": "automation switched on",
	"hist.reason.back_online": "device returned",
	"hist.reason.clear_override": "back to automation",
	"hist.reason.config_saved": "settings saved",
	"hist.reason.dawn": "dawn",
	"hist.reason.direct": "direct command",
	"hist.reason.early_off_time": "early off",
	"hist.reason.echo_correction": "correction after feedback",
	"hist.reason.other": "other reason",
	"hist.reason.pause_ended": "pause ended",
	"hist.reason.plan": "schedule",
	"hist.reason.presence": "presence",
	"hist.reason.reconcile": "comparison with the plan",
	"hist.reason.release": "release",
	"hist.reason.restored": "group restored",
	"hist.reason.retry": "retry",
	"hist.reason.retry_dropped": "retry cancelled",
	"hist.reason.season_end": "season ended",
	"hist.reason.temporary": "temporary command",
	"hist.reason.temporary_ended": "“Temporary” ended",
	"hist.reason.temporary_restore": "state before “Temporary”",
	"hist.release": "Released",
	"hist.skip.away": "nobody home",
	"hist.skip.early_end": "subgroup ends early",
	"hist.skip.early_off_present": "off early because someone is home",
	"hist.skip.manual": "manual mode",
	"hist.skip.missing": "device missing",
	"hist.skip.not_controlled": "group is not being controlled",
	"hist.skip.not_today": "no time window today",
	"hist.skip.on_schedule": "already on schedule",
	"hist.skip.other": "other reason",
	"hist.skip.retry_obsolete": "retry outdated",
	"hist.skip.schedule": "schedule says otherwise",
	"hist.skip.send_obsolete": "outdated before sending",
	"hist.skip.temporary": "“Temporary” takes priority",
	"hist.skip.window_excluded": "time window does not apply today",
	"hist.skipped": "{what, select, on {Switching on} off {Switching off} other {Command}} skipped – {reason}",
	"hist.temporary_dropped_offline": "Temporary command dropped while offline",
	"hist.temporary_ended": "Temporary command ended",
	"hist.unavailable": "Device not reachable",
	"hist.waiting_stagger": "Waiting for its turn in the sequence",
	"history.all_groups": "All groups",
	"history.config_only": "Only configuration changes",
	"history.empty": "Nothing recorded yet.",
	"history.filter": "Filter",
	"history.group": "Group",
	"history.only_deviations": "Only deviations and problems",
	"history.unknown_user": "unknown",
	"legend.now": "now {time}",
	"legend.soll": "planned on",
	"light_profile.add": "Add light…",
	"light_profile.add_point": "Add point",
	"light_profile.both": "Colour and brightness",
	"light_profile.brightness": "Brightness only",
	"light_profile.brightness_pct": "Brightness (%)",
	"light_profile.color_only": "Colour only",
	"light_profile.controls": "Values to control",
	"light_profile.fixed": "Fixed value",
	"light_profile.help": "Without a light profile, the scheduler only switches lights on and off. It changes only the values you select. One point sets a fixed value. Multiple points create a gradual change with updates every minute.",
	"light_profile.none": "On/off only",
	"light_profile.point": "{percent}% of window",
	"light_profile.remove": "Remove light profile for {name}",
	"light_profile.remove_point": "Remove point: {point}",
	"light_profile.rgb": "Colour",
	"light_profile.title": "Light profiles",
	"master.pause": "Pause all",
	"master.pause_text": "Nothing is switched automatically while the master switch is off. Direct commands still work. Groups keep their own settings.",
	"master.paused": "paused",
	"master.resume": "Resume",
	"master.resume_text": "All controlled groups are reconciled with their plan right away.",
	"master.running": "running",
	"master.title": "Automation (all groups)",
	"names.none": "No names to delete in this scope.",
	"names.reset_subgroup": "Reset names of this subgroup …",
	"names.scope": "Which names?",
	"names.scope_group": "Whole group",
	"names.scope_main": "Main group only (without subgroups)",
	"names.scope_member": "A single device",
	"names.scope_subgroup": "Subgroup {name}",
	"nav.groups": "Groups",
	"nav.history": "History",
	"nav.overview": "Overview",
	"nav.search": "Search",
	"notice.conflict": "{device} is in two active groups.",
	"notice.count": "{n, plural, one {# notice} other {# notices}}",
	"notice.failed": "Switching {device} failed after several attempts.",
	"notice.manual": "{device} was switched at the device or outside Home Assistant.",
	"notice.manual_automation": "{device} was switched by another automation.",
	"notice.missing": "{device} no longer exists in Home Assistant (group {group}).",
	"notice.more": "{n, plural, one {# more} other {# more}}",
	"notice.none": "Nothing to report.",
	"notice.offline": "{device} is not reachable – it will be switched on when it returns.",
	"notice.source": "A presence source is not reachable ({device}).",
	"notice.title": "Notices",
	"occasion.fasching": "Carnival",
	"occasion.feier": "Party",
	"occasion.fruehling": "Spring",
	"occasion.ganzjaehrig": "All year",
	"occasion.halloween": "Halloween",
	"occasion.herbst": "Autumn",
	"occasion.ostern": "Easter",
	"occasion.sommer": "Summer",
	"occasion.sonstiges": "Other",
	"occasion.weihnachten": "Christmas",
	"occasion.winter": "Winter",
	"overview.day_choice": "Choose day",
	"overview.device_note": "{device}: {note}",
	"overview.empty_text": "Create a group for your decoration sockets and lamps, set when they shine, and the group does the rest.",
	"overview.empty_title": "No decoration group yet",
	"overview.group_plan": "Schedule for {name} on {day}",
	"overview.hold": "{reason, select, master_off {Automation of all groups off} paused_until {Automation paused until {until}} off_season {Outside the season} subgroup_paused {Automation of the subgroup off} other {Automation off}}. The switch only turns on or off, without an end time.",
	"overview.master_off": "The automation is paused: nothing is switched automatically.",
	"overview.no_devices": "No devices in this group yet.",
	"overview.offline": "{device} is offline.",
	"overview.only_noteworthy": "Only noteworthy",
	"overview.part_manual": "Switched by hand.",
	"overview.pick_day": "Pick a date",
	"overview.plan_loading": "Loading schedule…",
	"overview.plan_retry": "Could not load schedule – try again",
	"overview.presence_effect": "The presence rule affects switching for this day.",
	"overview.presence_future": "Presence can change switching. Its effect on this day is not known yet.",
	"overview.presence_no_effect": "There is no known effect from the presence rule on this day so far.",
	"overview.presence_off": "{time} · {device}: Switch-off command due to the presence rule.",
	"overview.presence_on": "{time} · {device}: Switch-on command due to the presence rule.",
	"overview.presence_skipped": "{time} · {device}: Scheduled switching action skipped due to the presence rule.",
	"overview.sub_past": "{date} · looking back",
	"overview.sub_plan": "{date} · plan only",
	"overview.sub_today": "{date} · today",
	"overview.temp_all": "Temporarily {state, select, on {on} other {off}}: automation overridden until {until}.",
	"overview.temp_part": "{name} temporarily {state, select, on {on} other {off}}: automation overridden until {until}.",
	"overview.temp_some": "{n, plural, one {# device} other {# devices}} temporarily {state, select, on {on} other {off}}: automation overridden for {n, plural, one {it} other {them}} until {until}.",
	"overview.today": "Today",
	"overview.tomorrow": "Tomorrow",
	"overview.yesterday": "Yesterday",
	"panel.admin_only": "Only administrators can use Decor Scheduler.",
	"panel.error": "Could not load the data.",
	"panel.menu": "Open sidebar",
	"panel.retry": "Try again",
	"panel.title": "Deko",
	"pattern.and": "and",
	"pattern.between": "between",
	"pattern.fixed": "Fixed",
	"pattern.interval": "Interval",
	"pattern.jitter": "Random shift of the start time ±",
	"pattern.like_on": "like on",
	"pattern.off_like_on": "Switch off the same way as on",
	"pattern.random": "Random order",
	"pattern.random_interval": "Random",
	"pattern.reverse": "Reverse the order when switching off",
	"pattern.sequential": "One after another",
	"pattern.simultaneous": "All at once",
	"presence.absent_after": "Absent after no detection for",
	"presence.add_helper": "Helper",
	"presence.add_motion": "Motion / presence sensor",
	"presence.add_tracker": "Person / tracker",
	"presence.bedroom_hint": "Plain motion sensors do not see sleepers – use a person or a mmWave presence sensor in bedrooms.",
	"presence.change": "Choose entity: {name}",
	"presence.choose": "Choose\xA0…",
	"presence.early_off_at": "Early-off time",
	"presence.early_off_when_present": "Off early if somebody is home",
	"presence.early_off_when_present_hint": "From the chosen time on: somebody home → off; nobody home → stays on until the normal end.",
	"presence.kind_helper": "Helper",
	"presence.kind_motion": "Motion / presence sensor",
	"presence.kind_tracker": "Person / tracker",
	"presence.more": "{n, plural, one {# more match} other {# more matches}}: narrow down the search.",
	"presence.need_source": "Add at least one source, otherwise this cannot be saved.",
	"presence.none": "Does not matter",
	"presence.none_hint": "Only the schedule counts.",
	"presence.none_summary": "Does not matter",
	"presence.only_when_present": "Only when somebody is home",
	"presence.only_when_present_hint": "Nobody home → off; somebody returns → on again.",
	"presence.present_when": "Counts as home when",
	"presence.remove_source_of": "Remove source {name}",
	"presence.rule": "Rule",
	"presence.search": "Search by name or entity",
	"presence.sources": "Sources (any of them counts)",
	"presence.tracker_note": "Counts as away when not at home for at least 10 minutes.",
	"presence.when_off": "it is off",
	"presence.when_on": "it is on",
	"reason.away": "Off – nobody home (window until {until})",
	"reason.early_end": "Off – subgroup ends early (until {until})",
	"reason.early_off_present": "Off – somebody home after the early-off time (window until {until})",
	"reason.manual": "{state, select, on {On} off {Off} other {–}} – {source, select, user {switched by hand (in Home Assistant)} automation {switched by an automation (counts as manual)} other {switched at the device or outside Home Assistant}} since {since}, valid until {until}",
	"reason.missing": "Missing – {entity} no longer exists in Home Assistant",
	"reason.not_controlled.master_off": "Not controlled – master switch off (automation of all groups paused)",
	"reason.not_controlled.off_season": "Not controlled – out of season (next start {until})",
	"reason.not_controlled.paused": "Not controlled – the group's automation is paused",
	"reason.not_controlled.paused_until": "Not controlled – paused until {until}",
	"reason.not_controlled.subgroup_paused": "Not controlled – the subgroup's automation is paused",
	"reason.not_today": "Off – no time window today",
	"reason.on_schedule": "On – time window until {until}",
	"reason.presence_unclear": "presence unclear – schedule applies",
	"reason.schedule": "Off – outside the time windows",
	"reason.temporary": "{state, select, on {On} off {Off} other {–}} – temporarily until {until}",
	"reason.unknown": "Unknown reason ({code})",
	"reason.window_excluded": "Off – this time window is not used by the subgroup",
	"release.archive_mode": "Archive mode",
	"release.do_archive": "Archive",
	"release.do_delete": "Delete",
	"release.do_remove-member": "Remove",
	"release.res_already_off": "already off",
	"release.res_not_reached": "not reached",
	"release.res_sent": "off confirmed",
	"release.result": "Result per device",
	"release.text_archive": "The group {name} stops switching and gives up its devices.",
	"release.text_delete": "The group {name} is deleted for good.",
	"release.text_remove-member": "{name} is released from this group.",
	"release.title_archive": "Archive {name}",
	"release.title_delete": "Delete {name}",
	"release.title_remove-member": "Remove {name}",
	"release.turn_off": "Turn devices off now",
	"release.turn_off_hint": "One single command to the reachable devices; nothing is retried later.",
	"release.with_devices": "With devices",
	"release.with_devices_hint": "Device list and decoration names stay saved.",
	"release.without_devices": "Without devices",
	"release.without_devices_hint": "Only the settings stay.",
	"replace.btn": "Replace …",
	"replace.btn_of": "Replace {name}",
	"replace.busy": "Already in an active group – remove it there first.",
	"replace.do": "Replace with this",
	"replace.hint": "The new device takes over the decoration name, subgroup and position. It must not be in another active group.",
	"replace.self": "Current device",
	"replace.title": "Replace {name}",
	"search.active": "Active group",
	"search.also_archive": "Also in the archive: {group}",
	"search.archive": "Only in the archive",
	"search.assign_text": "Which group should {device} join?",
	"search.blocked_by_groups": "Locked: a member of this HA group is in another group.",
	"search.free": "Not assigned",
	"search.hint": "Decoration names, Home Assistant names, areas – also earlier ones.",
	"search.none": "Nothing found.",
	"search.only_archive": "Only in the archive: {group}",
	"search.placeholder": "Search devices",
	"search.short": "Search device",
	"search.title": "Find a device",
	"search.to_group": "To group\xA0…",
	"season.devices_on": "{n, plural, one {# device is on} other {# devices are on}}",
	"season.end": "End season",
	"season.end_effect": "Pauses the automation and deletes the decoration names of the chosen groups.",
	"season.end_title": "End season: {occasion}",
	"season.has_own_season": "Has its own season and rests by itself from {date} anyway; ending switches the automation off, so it will not start by itself next year.",
	"season.none": "No matching groups.",
	"season.paused_hold": "Paused groups keep their devices reserved. To free them, archive the group.",
	"season.start": "Start season",
	"season.start_effect": "Switches the automation on again and reconciles with the plan. Afterwards, enter the decoration names.",
	"season.start_title": "Start season: {occasion}",
	"settings.changes": "{n, plural, one {# change} other {# changes}}",
	"settings.dawn": "Dawn rule",
	"settings.dawn_hint": "Devices switched on by hand outside all windows go off at sunrise +30 minutes.",
	"settings.docs": "Documentation",
	"settings.echo": "Echo window",
	"settings.echo_hint": "For this long after a command of its own, the integration takes a matching response of the device as confirmation, not as switching by hand. Increase it for slow devices.",
	"settings.group_removed": "deleted group",
	"settings.history_days": "History (days)",
	"settings.history_days_hint": "How long switching events and changes stay in the history. Older entries are deleted.",
	"settings.no_changes": "no change",
	"settings.restore": "Restore this state",
	"settings.restore_affects": "Switches right away: {devices}",
	"settings.restore_affects_none": "No device switches right away.",
	"settings.restore_errors": "This state cannot be restored:",
	"settings.restore_removes": "Groups that will be deleted:",
	"settings.restore_runtime": "Pauses, manual operation and temporary commands are never restored.",
	"settings.restore_skipped": "Skipped (archived – restore from the archive):",
	"settings.restore_stale": "The configuration changed meanwhile – preview updated.",
	"settings.restore_text": "Restore the state of {time}: {summary}",
	"settings.settle": "Calm-down time after start",
	"settings.settle_hint": "Waiting time after a Home Assistant restart so that all devices can report. After that, the automation catches up with the plan.",
	"settings.state_off": "off",
	"settings.state_on": "on",
	"settings.title": "Settings",
	"settings.tour": "Introduction and tour",
	"settings.undo": "Undo changes",
	"settings.undo_empty": "No earlier states.",
	"status.away": "Off – nobody home",
	"status.early_off": "Early off – somebody home",
	"status.manual_off": "Manual (off)",
	"status.manual_on": "Manual (on)",
	"status.no_devices": "No devices",
	"status.not_today": "No window today",
	"status.off_schedule": "Off",
	"status.off_season": "Out of season",
	"status.on_schedule": "On",
	"status.partly_manual": "Partly manual",
	"status.paused": "Paused",
	"status.problem": "Problem",
	"status.switching": "Switching",
	"status.temporary": "Temporary",
	"template.all_night": "All night",
	"template.apply": "Apply template",
	"template.ask_text": "{n, plural, one {The windows are replaced. This subgroup setting no longer applies:} other {The windows are replaced. These # subgroup settings no longer apply:}}",
	"template.ask_title": "Apply template {name}?",
	"template.ask_undo": "You can undo this until you save.",
	"template.custom": "Custom",
	"template.early_before": "{n}\xA0min before the group ends",
	"template.evening": "Evenings",
	"template.loss_early": "{subgroup}: ends early in window {window} ({what})",
	"template.loss_excluded": "{subgroup}: window {window} was deselected",
	"template.morning_evening": "Morning and evening",
	"timed.custom": "Other …",
	"timed.date": "Date",
	"timed.do_temporary": "Set",
	"timed.ends_at": "Ends on {when}",
	"timed.for": "For",
	"timed.off": "Off",
	"timed.on": "On",
	"timed.problem_duration_invalid": "Please choose a duration.",
	"timed.problem_too_far": "That is too far ahead.",
	"timed.problem_until_in_past": "This time is in the past.",
	"timed.problem_until_missing": "Please choose a date and a time.",
	"timed.state": "Switch",
	"timed.temporary_btn": "Temporarily on/off …",
	"timed.temporary_note": "Afterwards the plan applies again (or the previous state if the group is not controlled). Switching by hand on the device ends it for that device.",
	"timed.temporary_title": "Temporarily: {name}",
	"timed.time": "Time",
	"timed.until": "Or until a point in time",
	"timed.until_pick": "Until date and time",
	"toast.added": "Device added",
	"toast.archived": "Group archived",
	"toast.cleared": "Back to automation",
	"toast.created": "Group created",
	"toast.deleted": "Group deleted",
	"toast.device_added_draft": "Added – save to apply",
	"toast.duplicated": "Group duplicated",
	"toast.master_off": "Automation paused",
	"toast.master_on": "Automation resumed",
	"toast.moved": "Device moved",
	"toast.names_reset": "Decoration names deleted",
	"toast.removed": "Device removed",
	"toast.replaced": "Device replaced",
	"toast.restored": "Group restored",
	"toast.restored_config": "State restored",
	"toast.saved": "Saved",
	"toast.season_ended": "Season ended",
	"toast.season_started": "Season started",
	"toast.switched_off": "Switched off",
	"toast.switched_on": "Switched on",
	"toast.template_applied": "Template applied – the windows were replaced.",
	"toast.template_saved": "Template saved",
	"toast.temporary": "Temporary command set",
	"tour.choose": "Show me around?",
	"tour.demo_banner": "Demo mode – nothing is saved, nothing is switched",
	"tour.demo_note": "Demo mode: nothing was changed.",
	"tour.done": "Done",
	"tour.end": "End",
	"tour.idea1": "Decoration comes and goes, your settings stay.",
	"tour.idea1_title": "Decoration comes and goes",
	"tour.idea2": "You say when which decoration shines – the group does the rest, also after a restart or a radio outage.",
	"tour.idea2_title": "You say when",
	"tour.idea3": "If something does not shine, it says right next to it why.",
	"tour.idea3_title": "Always a reason",
	"tour.later": "Later",
	"tour.long": "Detailed tour (14 steps)",
	"tour.s_archive": "Archived groups never switch and release their devices.",
	"tour.s_archive_title": "The archive",
	"tour.s_automation": "Switch it off to pause the group. Direct commands still work.",
	"tour.s_automation_title": "Automation of a group",
	"tour.s_dashboard": "For other people in the house, a normal dashboard with the group switches and status is enough – no admin rights needed.",
	"tour.s_dashboard_title": "Dashboards",
	"tour.s_editor": "Under “When”, set a fixed colour and brightness or a gradual change for each light in a time window.",
	"tour.s_editor_title": "The group editor",
	"tour.s_groups": "Switch the automation of each group on or off here. Tap a name to edit the group.",
	"tour.s_groups_title": "Groups",
	"tour.s_help": "Open the introduction again at any time with this button.",
	"tour.s_help_title": "Help",
	"tour.s_history": "Everything the groups decided, including skipped switching.",
	"tour.s_history_title": "History",
	"tour.s_manual": "If someone switches a device by hand, the group respects it until that device's next switching point.",
	"tour.s_manual_title": "Manual operation",
	"tour.s_names": "Give every socket a temporary name such as “Window stars”. You can reset them per group in the editor.",
	"tour.s_names_title": "Decoration names",
	"tour.s_overview": "See one schedule per group and the most important notices.",
	"tour.s_overview_title": "The overview",
	"tour.s_search": "Find a device and see where it belongs.",
	"tour.s_search_title": "Search",
	"tour.s_season": "At the end of Christmas, end the season: the automations pause and the decoration names are deleted. Next year, start it again.",
	"tour.s_season_title": "End and start a season",
	"tour.s_statusline": "Notices tell you, for example, which devices are unreachable.",
	"tour.s_statusline_title": "The status line",
	"tour.s_temporary": "This switch turns the group on or off for some time or until a time; afterwards the plan applies again. If the automation is off, it only switches on and off.",
	"tour.s_temporary_title": "Temporarily on or off",
	"tour.s_timebar": "The bar shows when the group is scheduled to be on.",
	"tour.s_timebar_title": "The 24-hour bar",
	"tour.short": "Short tour (5 steps)",
	"tour.step": "Step {n} of {total}",
	"tour.title": "Introduction",
	"winskip.other": "other reason",
	"winskip.out_of_season": "outside the season",
	"winskip.sun_event_missing": "the required sun event does not occur on this day",
	"winskip.weekday": "not on this weekday",
	"winskip.window_empty": "the end is not after the start",
	"winskip.window_invalid": "the limits contradict each other",
	"winskip.window_too_long": "the window would be longer than 24 hours"
}, _i = /* @__PURE__ */ t({ default: () => vi }), vi = {
	"archive.auto_on": "Activar el modo automático enseguida",
	"archive.blocked_note": "{n, plural, one {Resuelve primero # conflicto.} many {Resuelve primero # conflictos.} other {Resuelve primero # conflictos.}}",
	"archive.conflict_in": "{device} está en {group}",
	"archive.conflict_via": "(a través de {device})",
	"archive.conflicts_title": "{n, plural, one {Bloqueado: # dispositivo ya está en un grupo activo} many {Bloqueado: # dispositivos ya están en grupos activos} other {Bloqueado: # dispositivos ya están en grupos activos}}",
	"archive.devices": "{n, plural, one {# dispositivo} many {# dispositivos} other {# dispositivos}}",
	"archive.empty": "El archivo está vacío.",
	"archive.keep": "Mantener",
	"archive.missing_title": "{n, plural, one {# dispositivo ya no existe en Home Assistant} many {# dispositivos ya no existen en Home Assistant} other {# dispositivos ya no existen en Home Assistant}}",
	"archive.move_here": "Mover aquí",
	"archive.move_marked": "Se moverá aquí al restaurar (se quita del otro grupo sin apagarlo).",
	"archive.preview_none": "Nada se conmuta de inmediato.",
	"archive.preview_off": "Nada se conmuta: el modo automático sigue desactivado hasta que lo actives.",
	"archive.preview_title": "Se conmuta de inmediato:",
	"archive.remove": "Quitar",
	"archive.remove_there": "Quitar del otro grupo",
	"archive.restore": "Restaurar",
	"archive.restore_note": "Las pausas, los modos manuales y los comandos temporales antiguos nunca se reactivan.",
	"archive.restore_title": "Restaurar {name}",
	"archive.since": "desde el {date}",
	"archive.title": "Archivo ({n})",
	"archive.will_keep": "Se queda en el grupo y se indica que falta.",
	"archive.will_remove": "Se quitará después de restaurar.",
	"archive.will_replace": "Se sustituirá por {name} después de restaurar.",
	"chain.controlled": "El grupo está controlado (interruptor, modo automático, pausa, temporada)",
	"chain.early_end": "Final anticipado del subgrupo no alcanzado",
	"chain.exists": "El dispositivo existe en Home Assistant",
	"chain.manual": "Sin modo manual",
	"chain.on": "Si no, encendido",
	"chain.presence": "La presencia lo permite",
	"chain.temporary": "Sin comando temporal",
	"chain.window": "Dentro de una franja horaria",
	"check.duplicate_id": "Un ID se usa más de una vez.",
	"check.early_end_later_than_group": "Un subgrupo no puede terminar más tarde que el grupo.",
	"check.early_off_never_effective": "“Apagar antes” nunca cae dentro de una franja horaria y por eso nunca se aplica.",
	"check.early_off_without_time": "“Apagar antes si hay alguien en casa” necesita una hora.",
	"check.end_before_start": "La temporada termina antes de empezar.",
	"check.group_archived": "El grupo está archivado.",
	"check.invalid": "Ajuste no válido.",
	"check.invalid_anchor": "La fecha de referencia de la temporada no es válida.",
	"check.invalid_day": "Ese mes no tiene ese día (temporada).",
	"check.invalid_entity": "Solo los interruptores y las luces pueden ser dispositivos decorativos.",
	"check.invalid_id": "ID de grupo no válido.",
	"check.invalid_interval": "El intervalo entre conmutaciones no es válido (tanto para encender como para apagar).",
	"check.invalid_month": "El mes de la temporada no es válido.",
	"check.invalid_time": "Introduce las horas sin zona horaria.",
	"check.invalid_weekdays": "Elige al menos un día de la semana.",
	"check.light_profile_needs_light": "Los perfiles de iluminación solo están disponibles para las luces.",
	"check.light_profile_unknown_member": "El perfil de iluminación hace referencia a un dispositivo desconocido.",
	"check.longer_than_a_year": "La temporada dura más de un año.",
	"check.member_conflict": "Un dispositivo ya está en otro grupo activo.",
	"check.negative_jitter": "La desviación aleatoria no puede ser negativa.",
	"check.not_before_after_not_after": "“No antes de” es posterior a “no después de”.",
	"check.offset_too_large": "El desplazamiento de días de la temporada es demasiado grande.",
	"check.other": "Ajuste no válido.",
	"check.out_of_range": "Un valor numérico está fuera del rango permitido.",
	"check.own_entity": "Los interruptores del propio Decor Scheduler no pueden ser dispositivos decorativos.",
	"check.presence_without_source": "Falta una fuente para la regla de presencia.",
	"check.schema": "Entrada no válida.",
	"check.stale_revision": "La configuración se ha cambiado mientras tanto. Vuelve a cargar.",
	"check.unknown_subgroup": "Un dispositivo hace referencia a un subgrupo que no existe.",
	"check.unknown_window": "Un subgrupo hace referencia a una franja horaria que no existe.",
	"check.window_never_valid": "Esta franja horaria se omite todos los días (el final nunca es posterior al inicio).",
	"common.back": "Volver",
	"common.cancel": "Cancelar",
	"common.close": "Cerrar",
	"common.loading": "Cargando\xA0…",
	"common.minus1": "1 menos",
	"common.minus30s": "30 segundos menos",
	"common.minus5": "5 minutos menos",
	"common.next": "Siguiente",
	"common.plus1": "1 más",
	"common.plus30s": "30 segundos más",
	"common.plus5": "5 minutos más",
	"common.undo": "Deshacer",
	"create.do": "Crear grupo",
	"create.template": "Plantilla",
	"date.advent_1": "1.er domingo de Adviento",
	"date.day": "Día",
	"date.days": "días",
	"date.easter_sunday": "Domingo de Pascua",
	"date.fixed": "Fecha fija",
	"date.month": "Mes",
	"device.actions": "Acciones",
	"device.chain": "Cadena de decisión actual",
	"device.clear": "Volver al modo automático",
	"device.control": "Control: {value}",
	"device.controlled": "el grupo está controlado",
	"device.events": "Eventos del {date}",
	"device.in_archive": "Solo en el archivo: {group}",
	"device.missing_hint": "Este dispositivo ya no existe en Home Assistant. Sustitúyelo por uno nuevo (se conservan el nombre, el subgrupo y la posición) o quítalo.",
	"device.no_events": "No hay eventos este día.",
	"device.open": "Abrir detalles de {name}",
	"device.remove": "Quitar del grupo",
	"device.turn_off": "Apagar ahora",
	"device.turn_on": "Encender ahora",
	"device.unassigned": "Este dispositivo no está en ningún grupo activo.",
	"device.week": "Últimos 7 días",
	"discard.leave": "Descartar",
	"discard.stay": "Seguir editando",
	"discard.text": "Tus cambios en este grupo aún no se han guardado.",
	"discard.title": "¿Descartar los cambios?",
	"edge.clock": "Hora",
	"edge.not_after": "No después de",
	"edge.not_before": "No antes de",
	"edge.sunrise": "Amanecer",
	"edge.sunset": "Atardecer",
	"edge.time": "Hora",
	"editor.add": "Añadir",
	"editor.add_devices": "Dispositivos",
	"editor.add_subgroup": "Subgrupo",
	"editor.add_window": "Franja horaria",
	"editor.advanced": "Mostrar ajustes avanzados",
	"editor.already_here": "ya está aquí",
	"editor.as_text": "Mostrar como texto",
	"editor.clear_all": "Todos al modo automático",
	"editor.computed": "= {start}–{end} hoy",
	"editor.decor_name": "Nombre de la decoración",
	"editor.device_missing": "ya no existe en Home Assistant",
	"editor.devices": "Dispositivos ({n})",
	"editor.devices_n": "{n, plural, one {# dispositivo} many {# dispositivos} other {# dispositivos}}",
	"editor.discard": "Descartar",
	"editor.early_at": "A una hora o según el sol",
	"editor.early_before_end": "Minutos antes del final del grupo",
	"editor.early_end": "Apagar antes",
	"editor.early_none": "No",
	"editor.end": "Fin",
	"editor.end_next_day": "Termina al día siguiente",
	"editor.errors": "{n, plural, one {# problema} many {# problemas} other {# problemas}}: aún no se puede guardar",
	"editor.help_devices": "Los enchufes y las luces de este grupo. Nombre de la decoración = nombre temporal para esta temporada (el nombre de Home Assistant se mantiene). Un dispositivo solo puede estar en un grupo activo: “Mover aquí” lo traslada a este grupo. “Sustituir” cambia un enchufe averiado y conserva el nombre, el subgrupo y la posición.",
	"editor.help_how": "Cómo se conmutan los dispositivos al inicio y al final de una franja: todos a la vez, uno tras otro o en orden aleatorio con pausas. Ayuda con redes inalámbricas débiles.",
	"editor.help_of": "Ayuda: {name}",
	"editor.help_presence": "La presencia es opcional: solo cuando hay alguien en casa, o apagar antes cuando hay alguien en casa. Si no hay datos de presencia, se aplica solo el horario.",
	"editor.help_preview": "Lo que hará el grupo hoy, mañana o en los próximos 7 días con los ajustes actuales (también los no guardados).",
	"editor.help_subgroups": "Partes del grupo con reglas propias: desmarcar franjas, apagar antes, presencia propia. Asigna los dispositivos arriba, en “Dispositivos”. El horario nunca enciende un subgrupo fuera de las franjas del grupo.",
	"editor.help_when": "Franjas horarias en las que la decoración está encendida: hora fija o amanecer/atardecer ± minutos, si quieres solo algunos días de la semana. Las plantillas sustituyen todas las franjas. La temporada limita cada año todo el grupo a un rango de fechas.",
	"editor.how": "Cómo",
	"editor.impact": "{n, plural, one {Al guardar, # dispositivo se ajusta de inmediato al horario} many {Al guardar, # dispositivos se ajustan de inmediato al horario} other {Al guardar, # dispositivos se ajustan de inmediato al horario}}",
	"editor.main_part": "Grupo principal",
	"editor.move_down": "Bajar",
	"editor.move_here": "Mover aquí",
	"editor.move_up": "Subir",
	"editor.name": "Nombre",
	"editor.names_reset": "Restablecer nombres de la decoración\xA0…",
	"editor.names_reset_do": "Borrar nombres",
	"editor.names_reset_text": "{n, plural, one {Se borrará # nombre.} many {Se borrarán # nombres.} other {Se borrarán # nombres.}} No se conmuta nada.",
	"editor.no_devices": "Aún no hay dispositivos",
	"editor.not_found": "Este grupo no existe.",
	"editor.occasion": "Ocasión",
	"editor.off": "Apagado",
	"editor.on": "Encendido",
	"editor.presence": "Presencia",
	"editor.presence_inherit": "Como el grupo",
	"editor.presence_none": "Ninguna",
	"editor.presence_own": "Ajuste propio",
	"editor.preview": "Vista previa del día",
	"editor.preview_day_none": "Nada previsto.",
	"editor.preview_none": "Nada previsto hoy",
	"editor.preview_sticky": "Hoy: encendido {on} · apagado {off}",
	"editor.preview_today": "Hoy",
	"editor.preview_tomorrow": "Mañana",
	"editor.preview_week": "7 días",
	"editor.pv_off": "{what}: apagado",
	"editor.pv_on": "{what}: encendido",
	"editor.reload": "Recargar",
	"editor.remote_changed": "Este grupo se ha cambiado en otro lugar. Tus cambios aún no se han guardado.",
	"editor.remove_device": "Quitar {name}",
	"editor.remove_subgroup_of": "Eliminar el subgrupo {name}",
	"editor.remove_window": "Eliminar franja",
	"editor.save": "Guardar",
	"editor.save_bar": "Guardar",
	"editor.season": "Solo en una época del año",
	"editor.season_from": "Desde (incluido)",
	"editor.season_hint": "Se repite sola cada año.",
	"editor.season_on": "temporada",
	"editor.season_suggest": "Usar la sugerencia para esta ocasión",
	"editor.season_title": "Periodo del año",
	"editor.season_to": "Hasta (incluido)",
	"editor.start": "Inicio",
	"editor.sub_assign": "Asignar dispositivos",
	"editor.sub_assign_hint": "Aún no hay dispositivos. Asígnalos arriba, en “Dispositivos”: elige el subgrupo de cada dispositivo.",
	"editor.sub_auto_hint": "Desactivado: el modo automático ya no enciende ni apaga ningún dispositivo de este subgrupo, tampoco según el horario del grupo principal. Encender y apagar a mano sigue siendo posible.",
	"editor.sub_auto_now": "Se aplica al instante, sin guardar.",
	"editor.sub_auto_on": "Encender y apagar los dispositivos automáticamente",
	"editor.sub_auto_unsaved": "Disponible en cuanto se guarde el subgrupo.",
	"editor.sub_general": "Nombre y dispositivos",
	"editor.sub_no_rules": "sin reglas propias",
	"editor.sub_rules_hint": "Desactivado: las reglas propias de este subgrupo (franjas, apagado anticipado, presencia) se ignoran y sus dispositivos funcionan igual que el grupo principal. Las reglas se conservan.",
	"editor.sub_rules_ignored": "Reglas ignoradas",
	"editor.sub_rules_on": "Aplicar reglas propias",
	"editor.sub_without": "sin {windows}",
	"editor.subgroup": "Subgrupo",
	"editor.subgroup_name": "Nombre del subgrupo",
	"editor.subgroup_presence": "Presencia del subgrupo",
	"editor.subgroup_unnamed": "Subgrupo",
	"editor.subgroup_windows": "Franjas que usa este subgrupo",
	"editor.subgroups": "Subgrupos ({n})",
	"editor.subgroups_empty_short": "Ninguno: todo se conmuta a la vez",
	"editor.subgroups_explain": "Los subgrupos se conmutan con el grupo y solo pueden restringir, por ejemplo apagarse antes o tener su propia presencia.",
	"editor.templates": "Plantillas",
	"editor.unnamed": "Grupo sin nombre",
	"editor.unsaved": "Cambios sin guardar",
	"editor.weekdays": "Días de la semana",
	"editor.when": "Cuándo",
	"editor.when_none": "Aún no hay franja horaria",
	"editor.window_name": "Nombre de la franja",
	"editor.window_skipped": "Franja omitida hoy ({reason})",
	"editor.window_unnamed": "Franja",
	"error.device_conflict": "Un dispositivo ya está en otro grupo activo.",
	"error.duration_or_until": "Indica una duración o una hora de fin, no ambas.",
	"error.entity_required": "Elige un dispositivo.",
	"error.error": "Algo salió mal.",
	"error.group_archived": "Un grupo archivado no se puede editar. Restáuralo primero.",
	"error.group_or_config": "Error interno: falta el grupo o el borrador.",
	"error.invalid_config": "Los ajustes no son válidos.",
	"error.invalid_group": "El grupo no es válido.",
	"error.no_dawn": "Hoy no sale el sol, así que no hay amanecer + 30\xA0min.",
	"error.not_loaded": "Decor Scheduler no está cargado.",
	"error.revision_required": "Error interno: falta el estado. Vuelve a cargar.",
	"error.same_group": "El dispositivo ya está en este grupo.",
	"error.stale_revision": "Esto se ha cambiado mientras tanto. Vuelve a cargar e inténtalo de nuevo.",
	"error.unauthorized": "Solo los administradores pueden hacer esto.",
	"error.unknown_group": "Este grupo ya no existe. Vuelve a cargar.",
	"error.unknown_history": "Este estado guardado ya no existe.",
	"error.unknown_member": "Este dispositivo ya no forma parte del grupo. Vuelve a cargar.",
	"error.unknown_subgroup": "Este subgrupo ya no existe. Vuelve a cargar.",
	"error.unknown_template": "Esta plantilla ya no existe.",
	"error.until_in_past": "La hora está en el pasado.",
	"exec.failed": "falló",
	"exec.pending": "esperando confirmación",
	"exec.unavailable": "no disponible",
	"group.archive": "Archivar",
	"group.automation": "Modo automático",
	"group.automation_of": "Modo automático de {name}",
	"group.automation_off": "desactivado",
	"group.automation_on": "activado",
	"group.automation_paused": "en pausa",
	"group.by_hand": "encender o apagar a mano",
	"group.copy_name": "{name} (copia)",
	"group.count_on": "{on} de {total} encendidos",
	"group.delete": "Eliminar",
	"group.duplicate": "Duplicar",
	"group.manual_of": "Encender o apagar {name} a mano",
	"group.more": "Más acciones para {name}",
	"group.next": "Próxima conmutación: {when}",
	"group.next_none": "No hay conmutación prevista",
	"group.now": "{state, select, on {Ahora encendido} other {Ahora apagado}}",
	"group.open": "Abrir grupo {name}",
	"group.save_template": "Guardar como plantilla",
	"group.unreachable": "No disponibles: {n}",
	"groups.count": "{n, plural, one {# grupo} many {# grupos} other {# grupos}}",
	"groups.new": "Grupo",
	"groups.subtitle": "{groups, plural, one {# grupo activo} many {# grupos activos} other {# grupos activos}} · {occasions, plural, one {# ocasión} many {# ocasiones} other {# ocasiones}}",
	"hist.action.baseline": "estado inicial",
	"hist.action.config_apply": "configuración aplicada",
	"hist.action.entity_renamed": "dispositivo renombrado en Home Assistant",
	"hist.action.group_archive": "grupo archivado",
	"hist.action.group_create": "grupo creado",
	"hist.action.group_delete": "grupo eliminado",
	"hist.action.group_duplicate": "grupo duplicado",
	"hist.action.group_restore": "grupo restaurado",
	"hist.action.group_update": "grupo editado",
	"hist.action.member_add": "dispositivo añadido",
	"hist.action.member_move": "dispositivo movido",
	"hist.action.member_remove": "dispositivo quitado",
	"hist.action.member_reorder": "orden cambiado",
	"hist.action.member_replace": "dispositivo sustituido",
	"hist.action.member_set": "dispositivo editado",
	"hist.action.names_reset": "nombres de la decoración restablecidos",
	"hist.action.other": "cambio",
	"hist.action.restore": "estado anterior restaurado",
	"hist.action.season_end": "temporada terminada",
	"hist.action.season_start": "temporada iniciada",
	"hist.action.settings": "ajustes cambiados",
	"hist.back_online": "Dispositivo disponible de nuevo",
	"hist.command": "{state, select, on {Encendido} off {Apagado} other {Conmutado}} ({reason})",
	"hist.config": "Configuración cambiada: {action}",
	"hist.debounce": "El dispositivo informa: {state, select, on {encendido} off {apagado} other {un cambio}}. Se espera un momento para ver si se mantiene",
	"hist.external_ignored": "Conmutación externa ignorada, el grupo no está controlado ({source, select, user {usuario} automation {automatización} other {en el dispositivo o fuera de HA}})",
	"hist.failed": "{state, select, on {Error al encender} off {Error al apagar} other {Error al conmutar}}",
	"hist.ha_start": "Home Assistant se ha iniciado",
	"hist.ha_stop": "Home Assistant se ha detenido",
	"hist.history_gap_offline": "Home Assistant estaba apagado: se recuperan las conmutaciones perdidas",
	"hist.history_gap_unknown": "Home Assistant se detuvo de forma inesperada: tiempo de inactividad desconocido, se recuperan las conmutaciones perdidas",
	"hist.manual_detected": "{state, select, on {Encendido} off {Apagado} other {Conmutado}} desde fuera ({source, select, user {por un usuario} automation {por una automatización} other {en el dispositivo o fuera de Home Assistant}}): modo manual",
	"hist.member_conflict": "Dispositivo en dos grupos",
	"hist.not_reached": "Dispositivo no disponible ({reason})",
	"hist.offline": "No disponible al {state, select, on {encender} off {apagar} other {conmutar}} ({reason})",
	"hist.ov.absence_began": "ya no hay nadie en casa",
	"hist.ov.dawn": "amanecer + 30\xA0min",
	"hist.ov.early_off_time": "apagado anticipado",
	"hist.ov.max_48h": "tras 48 horas",
	"hist.ov.switch_point": "siguiente punto de conmutación",
	"hist.override_dropped": "Modo manual descartado, el grupo no está controlado",
	"hist.override_ended": "Modo manual terminado ({reason})",
	"hist.override_ended_plain": "Modo manual terminado",
	"hist.override_expired_offline": "El modo manual terminó mientras el dispositivo estaba sin conexión",
	"hist.pause_ended": "Pausa terminada",
	"hist.presence.absent": "nadie en casa",
	"hist.presence.present": "alguien en casa",
	"hist.presence.unknown": "sin datos",
	"hist.presence_changed": "Presencia: {from} → {to}",
	"hist.reason.added": "nuevo en el grupo",
	"hist.reason.automation_on": "modo automático activado",
	"hist.reason.back_online": "dispositivo disponible de nuevo",
	"hist.reason.clear_override": "vuelta al modo automático",
	"hist.reason.config_saved": "ajustes guardados",
	"hist.reason.dawn": "amanecer + 30\xA0min",
	"hist.reason.direct": "comando directo",
	"hist.reason.early_off_time": "apagado anticipado",
	"hist.reason.echo_correction": "corrección tras la confirmación",
	"hist.reason.other": "otro motivo",
	"hist.reason.pause_ended": "pausa terminada",
	"hist.reason.plan": "horario",
	"hist.reason.presence": "presencia",
	"hist.reason.reconcile": "ajuste al horario",
	"hist.reason.release": "liberación",
	"hist.reason.restored": "grupo restaurado",
	"hist.reason.retry": "reintento",
	"hist.reason.retry_dropped": "reintento cancelado",
	"hist.reason.season_end": "temporada terminada",
	"hist.reason.temporary": "comando temporal",
	"hist.reason.temporary_ended": "“Temporal” terminado",
	"hist.reason.temporary_restore": "estado antes de “Temporal”",
	"hist.release": "Liberado",
	"hist.skip.away": "nadie en casa",
	"hist.skip.early_end": "el subgrupo termina antes",
	"hist.skip.early_off_present": "apagado antes porque hay alguien en casa",
	"hist.skip.manual": "modo manual",
	"hist.skip.missing": "falta el dispositivo",
	"hist.skip.not_controlled": "el grupo no está controlado ahora",
	"hist.skip.not_today": "hoy no hay franja horaria",
	"hist.skip.on_schedule": "ya conforme al horario",
	"hist.skip.other": "otro motivo",
	"hist.skip.retry_obsolete": "reintento ya innecesario",
	"hist.skip.schedule": "el horario dice otra cosa",
	"hist.skip.send_obsolete": "innecesario antes de enviarse",
	"hist.skip.temporary": "“Temporal” tiene prioridad",
	"hist.skip.window_excluded": "la franja horaria no se aplica hoy",
	"hist.skipped": "{what, select, on {Encendido omitido} off {Apagado omitido} other {Comando omitido}}: {reason}",
	"hist.temporary_dropped_offline": "Comando temporal descartado, el dispositivo estaba sin conexión",
	"hist.temporary_ended": "Comando temporal terminado",
	"hist.unavailable": "Dispositivo no disponible",
	"hist.waiting_stagger": "Esperando su turno en la secuencia",
	"history.all_groups": "Todos los grupos",
	"history.config_only": "Solo cambios de configuración",
	"history.empty": "Aún no hay nada registrado.",
	"history.filter": "Filtrar",
	"history.group": "Grupo",
	"history.only_deviations": "Solo desviaciones y problemas",
	"history.unknown_user": "desconocido",
	"legend.now": "ahora {time}",
	"legend.soll": "encendido previsto",
	"light_profile.add": "Añadir luz…",
	"light_profile.add_point": "Añadir punto",
	"light_profile.both": "Color y brillo",
	"light_profile.brightness": "Solo brillo",
	"light_profile.brightness_pct": "Brillo (%)",
	"light_profile.color_only": "Solo color",
	"light_profile.controls": "Valores a controlar",
	"light_profile.fixed": "Valor fijo",
	"light_profile.help": "Sin un perfil de iluminación, el programador solo enciende y apaga las luces. Solo modifica los valores que selecciones. Un punto establece un valor fijo. Varios puntos crean un cambio gradual con actualizaciones cada minuto.",
	"light_profile.none": "Solo encendido/apagado",
	"light_profile.point": "{percent} % de la franja",
	"light_profile.remove": "Eliminar el perfil de iluminación de {name}",
	"light_profile.remove_point": "Eliminar punto: {point}",
	"light_profile.rgb": "Color",
	"light_profile.title": "Perfiles de iluminación",
	"master.pause": "Pausar todo",
	"master.pause_text": "Mientras el interruptor general esté desactivado, nada se conmuta automáticamente. Los comandos directos siguen funcionando. Los grupos conservan sus ajustes.",
	"master.paused": "en pausa",
	"master.resume": "Reanudar",
	"master.resume_text": "Los dispositivos de los grupos que vuelven a estar bajo control se ajustan de inmediato a su horario.",
	"master.running": "en marcha",
	"master.title": "Modo automático (todos los grupos)",
	"names.none": "No hay nombres que borrar en este ámbito.",
	"names.reset_subgroup": "Restablecer nombres de este subgrupo\xA0…",
	"names.scope": "¿Qué nombres?",
	"names.scope_group": "Todo el grupo",
	"names.scope_main": "Solo el grupo principal (sin subgrupos)",
	"names.scope_member": "Un solo dispositivo",
	"names.scope_subgroup": "Subgrupo {name}",
	"nav.groups": "Grupos",
	"nav.history": "Historial",
	"nav.overview": "Vista general",
	"nav.search": "Buscar",
	"notice.conflict": "{device} está en dos grupos activos.",
	"notice.count": "{n, plural, one {# aviso} many {# avisos} other {# avisos}}",
	"notice.failed": "No se pudo conmutar {device} tras varios intentos.",
	"notice.manual": "{device} se conmutó en el dispositivo o fuera de Home Assistant.",
	"notice.manual_automation": "{device} se conmutó por otra automatización.",
	"notice.missing": "{device} ya no existe en Home Assistant (grupo {group}).",
	"notice.more": "{n, plural, one {# más} many {# más} other {# más}}",
	"notice.none": "Nada que informar.",
	"notice.offline": "{device} no está disponible: se encenderá cuando vuelva.",
	"notice.source": "Una fuente de presencia no está disponible ({device}).",
	"notice.title": "Avisos",
	"occasion.fasching": "Carnaval",
	"occasion.feier": "Fiesta",
	"occasion.fruehling": "Primavera",
	"occasion.ganzjaehrig": "Todo el año",
	"occasion.halloween": "Halloween",
	"occasion.herbst": "Otoño",
	"occasion.ostern": "Pascua",
	"occasion.sommer": "Verano",
	"occasion.sonstiges": "Otro",
	"occasion.weihnachten": "Navidad",
	"occasion.winter": "Invierno",
	"overview.day_choice": "Elegir día",
	"overview.device_note": "{device}: {note}",
	"overview.empty_text": "Crea un grupo para tus enchufes y lámparas decorativas, indica cuándo se encienden y el grupo se encarga del resto.",
	"overview.empty_title": "Aún no hay grupo decorativo",
	"overview.group_plan": "Programación para {name} el {day}",
	"overview.hold": "{reason, select, master_off {Modo automático desactivado en todos los grupos} paused_until {Modo automático en pausa hasta {until}} off_season {Fuera de temporada} subgroup_paused {Modo automático del subgrupo desactivado} other {Modo automático desactivado}}. Aquí solo se enciende o apaga, sin hora de fin.",
	"overview.master_off": "El modo automático está en pausa: nada se conmuta automáticamente.",
	"overview.no_devices": "Aún no hay dispositivos en este grupo.",
	"overview.offline": "{device} está desconectado.",
	"overview.only_noteworthy": "Solo lo destacable",
	"overview.part_manual": "Cambiado a mano.",
	"overview.pick_day": "Elegir fecha",
	"overview.plan_loading": "Cargando la programación…",
	"overview.plan_retry": "No se ha podido cargar la programación. Inténtalo de nuevo.",
	"overview.presence_effect": "La regla de presencia afecta a los encendidos y apagados de ese día.",
	"overview.presence_future": "La presencia puede cambiar cuándo se encienden o apagan los dispositivos. Aún no se sabe cómo afectará a ese día.",
	"overview.presence_no_effect": "Hasta ahora no se ha observado ningún efecto de la regla de presencia en este día.",
	"overview.presence_off": "{time} · {device}: Comando de apagado debido a la regla de presencia.",
	"overview.presence_on": "{time} · {device}: Comando de encendido debido a la regla de presencia.",
	"overview.presence_skipped": "{time} · {device}: Se ha omitido una acción programada por la regla de presencia.",
	"overview.sub_past": "{date} · retrospectiva",
	"overview.sub_plan": "{date} · solo previsión",
	"overview.sub_today": "{date} · hoy",
	"overview.temp_all": "Temporalmente {state, select, on {encendido} other {apagado}}: modo automático anulado hasta {until}.",
	"overview.temp_part": "{name} temporalmente {state, select, on {encendido} other {apagado}}: modo automático anulado hasta {until}.",
	"overview.temp_some": "Temporalmente {state, select, on {encendido} other {apagado}} ({n, plural, one {# dispositivo} many {# dispositivos} other {# dispositivos}}): modo automático anulado para {n, plural, one {este} many {estos} other {estos}} hasta {until}.",
	"overview.today": "Hoy",
	"overview.tomorrow": "Mañana",
	"overview.yesterday": "Ayer",
	"panel.admin_only": "Solo los administradores pueden usar Decor Scheduler.",
	"panel.error": "No se pudieron cargar los datos.",
	"panel.menu": "Abrir barra lateral",
	"panel.retry": "Reintentar",
	"panel.title": "Decoración",
	"pattern.and": "y",
	"pattern.between": "entre",
	"pattern.fixed": "Fijo",
	"pattern.interval": "Intervalo",
	"pattern.jitter": "Desplazamiento aleatorio de la hora de inicio ±",
	"pattern.like_on": "como al encender",
	"pattern.off_like_on": "Apagar igual que al encender",
	"pattern.random": "Orden aleatorio",
	"pattern.random_interval": "Aleatorio",
	"pattern.reverse": "Invertir el orden al apagar",
	"pattern.sequential": "Uno tras otro",
	"pattern.simultaneous": "Todos a la vez",
	"presence.absent_after": "Ausente tras no detectar a nadie durante",
	"presence.add_helper": "Ayudante",
	"presence.add_motion": "Sensor de movimiento / presencia",
	"presence.add_tracker": "Persona / rastreador",
	"presence.bedroom_hint": "Los sensores de movimiento simples no detectan a quien duerme: en los dormitorios usa una persona o un sensor de presencia mmWave.",
	"presence.change": "Elegir entidad: {name}",
	"presence.choose": "Elegir\xA0…",
	"presence.early_off_at": "Hora de apagado anticipado",
	"presence.early_off_when_present": "Apagar antes si hay alguien en casa",
	"presence.early_off_when_present_hint": "Desde la hora elegida: alguien en casa → apagado; nadie en casa → sigue encendido hasta el final normal.",
	"presence.kind_helper": "Ayudante",
	"presence.kind_motion": "Sensor de movimiento / presencia",
	"presence.kind_tracker": "Persona / rastreador",
	"presence.more": "{n, plural, one {# resultado más} many {# resultados más} other {# resultados más}}: acota la búsqueda.",
	"presence.need_source": "Añade al menos una fuente; si no, no se puede guardar.",
	"presence.none": "No importa",
	"presence.none_hint": "Solo cuenta el horario.",
	"presence.none_summary": "No importa",
	"presence.only_when_present": "Solo si hay alguien en casa",
	"presence.only_when_present_hint": "Nadie en casa → apagado; alguien vuelve → encendido de nuevo.",
	"presence.present_when": "Indica que hay alguien en casa cuando",
	"presence.remove_source_of": "Eliminar la fuente {name}",
	"presence.rule": "Regla",
	"presence.search": "Buscar por nombre o entidad",
	"presence.sources": "Fuentes (basta con una)",
	"presence.tracker_note": "Cuenta como ausente si lleva al menos 10\xA0min fuera de casa.",
	"presence.when_off": "está desactivado",
	"presence.when_on": "está activado",
	"reason.away": "Apagado: nadie en casa (franja hasta {until})",
	"reason.early_end": "Apagado: el subgrupo termina antes (franja hasta {until})",
	"reason.early_off_present": "Apagado: hay alguien en casa tras la hora de apagado anticipado (franja hasta {until})",
	"reason.manual": "{state, select, on {Encendido} off {Apagado} other {–}}: {source, select, user {conmutado a mano (en Home Assistant)} automation {conmutado por una automatización (cuenta como manual)} other {conmutado en el dispositivo o fuera de Home Assistant}} desde {since}, válido hasta {until}",
	"reason.missing": "Falta: {entity} ya no existe en Home Assistant",
	"reason.not_controlled.master_off": "No controlado: interruptor general desactivado (modo automático en pausa para todos los grupos)",
	"reason.not_controlled.off_season": "No controlado: fuera de temporada (próximo inicio {until})",
	"reason.not_controlled.paused": "No controlado: el modo automático del grupo está en pausa",
	"reason.not_controlled.paused_until": "No controlado: en pausa hasta {until}",
	"reason.not_controlled.subgroup_paused": "No controlado: el modo automático del subgrupo está en pausa",
	"reason.not_today": "Apagado: hoy no hay franja horaria",
	"reason.on_schedule": "Encendido: franja horaria hasta {until}",
	"reason.presence_unclear": "presencia incierta: se aplica el horario",
	"reason.schedule": "Apagado: fuera de las franjas horarias",
	"reason.temporary": "{state, select, on {Encendido} off {Apagado} other {–}}: temporalmente hasta {until}",
	"reason.unknown": "Motivo desconocido ({code})",
	"reason.window_excluded": "Apagado: el subgrupo no usa esta franja horaria",
	"release.archive_mode": "Modo de archivo",
	"release.do_archive": "Archivar",
	"release.do_delete": "Eliminar",
	"release.do_remove-member": "Quitar",
	"release.res_already_off": "ya estaba apagado",
	"release.res_not_reached": "dispositivo no disponible",
	"release.res_sent": "apagado confirmado",
	"release.result": "Resultado por dispositivo",
	"release.text_archive": "El grupo {name} deja de conmutar y libera sus dispositivos.",
	"release.text_delete": "El grupo {name} se elimina definitivamente.",
	"release.text_remove-member": "{name} se libera de este grupo.",
	"release.title_archive": "Archivar {name}",
	"release.title_delete": "Eliminar {name}",
	"release.title_remove-member": "Quitar {name}",
	"release.turn_off": "Apagar los dispositivos ahora",
	"release.turn_off_hint": "Un único comando a los dispositivos disponibles; después no se reintenta nada.",
	"release.with_devices": "Con dispositivos",
	"release.with_devices_hint": "La lista de dispositivos y los nombres de la decoración se conservan.",
	"release.without_devices": "Sin dispositivos",
	"release.without_devices_hint": "Solo se conservan los ajustes.",
	"replace.btn": "Sustituir\xA0…",
	"replace.btn_of": "Sustituir {name}",
	"replace.busy": "Ya está en un grupo activo: quítalo primero del otro grupo.",
	"replace.do": "Sustituir por este",
	"replace.hint": "El nuevo dispositivo hereda el nombre de la decoración, el subgrupo y la posición. No puede estar en otro grupo activo.",
	"replace.self": "Dispositivo actual",
	"replace.title": "Sustituir {name}",
	"search.active": "Grupo activo",
	"search.also_archive": "También en el archivo: {group}",
	"search.archive": "Solo en el archivo",
	"search.assign_text": "¿A qué grupo debe ir {device}?",
	"search.blocked_by_groups": "Bloqueado: un miembro de este grupo de HA está en otro grupo.",
	"search.free": "Sin asignar",
	"search.hint": "Nombres de la decoración, nombres de Home Assistant, áreas, también los anteriores.",
	"search.none": "No se encontró nada.",
	"search.only_archive": "Solo en el archivo: {group}",
	"search.placeholder": "Buscar dispositivos",
	"search.short": "Buscar dispositivo",
	"search.title": "Encontrar un dispositivo",
	"search.to_group": "Al grupo\xA0…",
	"season.devices_on": "{n, plural, one {# dispositivo encendido} many {# dispositivos encendidos} other {# dispositivos encendidos}}",
	"season.end": "Terminar temporada",
	"season.end_effect": "Pone en pausa el modo automático y borra los nombres de la decoración de los grupos elegidos.",
	"season.end_title": "Terminar temporada: {occasion}",
	"season.has_own_season": "El grupo tiene su propia temporada y se detiene de todos modos a partir del {date}. Si la terminas, se desactiva el modo automático y el grupo no volverá a iniciarse solo el año que viene.",
	"season.none": "No hay grupos que coincidan.",
	"season.paused_hold": "Los grupos en pausa siguen reservando sus dispositivos. Para liberarlos, archiva el grupo.",
	"season.start": "Iniciar temporada",
	"season.start_effect": "Vuelve a activar el modo automático para ajustar los dispositivos al horario. Después, introduce los nombres de la decoración.",
	"season.start_title": "Iniciar temporada: {occasion}",
	"settings.changes": "{n, plural, one {# cambio} many {# cambios} other {# cambios}}",
	"settings.dawn": "Regla del amanecer + 30\xA0min",
	"settings.dawn_hint": "Los dispositivos encendidos a mano fuera de todas las franjas se apagan al amanecer + 30\xA0min.",
	"settings.docs": "Documentación",
	"settings.echo": "Ventana de eco",
	"settings.echo_hint": "Durante este tiempo tras una orden propia, una respuesta acorde del dispositivo cuenta como confirmación y no como accionamiento a mano. Auméntalo si los dispositivos son lentos.",
	"settings.group_removed": "grupo eliminado",
	"settings.history_days": "Historial (días)",
	"settings.history_days_hint": "Tiempo que se conservan las conmutaciones y los cambios en el historial. Las entradas más antiguas se eliminan.",
	"settings.no_changes": "sin cambios",
	"settings.restore": "Restaurar este estado",
	"settings.restore_affects": "Se conmuta de inmediato: {devices}",
	"settings.restore_affects_none": "Ningún dispositivo se conmuta de inmediato.",
	"settings.restore_errors": "Este estado no se puede restaurar:",
	"settings.restore_removes": "Grupos que se eliminarán:",
	"settings.restore_runtime": "Las pausas, el modo manual y los comandos temporales nunca se restauran.",
	"settings.restore_skipped": "Omitidos (archivados – restaurar desde el archivo):",
	"settings.restore_stale": "La configuración cambió mientras tanto – vista previa actualizada.",
	"settings.restore_text": "Restaurar el estado del {time}: {summary}",
	"settings.settle": "Tiempo de estabilización tras el arranque",
	"settings.settle_hint": "Tiempo de espera tras reiniciar Home Assistant para que todos los dispositivos puedan informar de su estado. Después, el modo automático se ajusta al horario.",
	"settings.state_off": "desactivado",
	"settings.state_on": "activado",
	"settings.title": "Configuración",
	"settings.tour": "Introducción y recorrido",
	"settings.undo": "Deshacer cambios",
	"settings.undo_empty": "No hay estados anteriores.",
	"status.away": "Apagado: nadie en casa",
	"status.early_off": "Apagado antes: alguien en casa",
	"status.manual_off": "Manual (apagado)",
	"status.manual_on": "Manual (encendido)",
	"status.no_devices": "Sin dispositivos",
	"status.not_today": "Hoy sin franja",
	"status.off_schedule": "Apagado",
	"status.off_season": "Fuera de temporada",
	"status.on_schedule": "Encendido",
	"status.partly_manual": "Parcialmente manual",
	"status.paused": "En pausa",
	"status.problem": "Problema",
	"status.switching": "Conmutando",
	"status.temporary": "Temporal",
	"template.all_night": "Toda la noche",
	"template.apply": "Aplicar plantilla",
	"template.ask_text": "{n, plural, one {Las franjas se sustituirán. Este ajuste de un subgrupo deja de aplicarse:} many {Las franjas se sustituirán. Estos # ajustes de subgrupos dejan de aplicarse:} other {Las franjas se sustituirán. Estos # ajustes de subgrupos dejan de aplicarse:}}",
	"template.ask_title": "¿Aplicar la plantilla {name}?",
	"template.ask_undo": "Puedes deshacerlo hasta que guardes.",
	"template.custom": "Personalizado",
	"template.early_before": "{n}\xA0min antes del final del grupo",
	"template.evening": "Por la noche",
	"template.loss_early": "{subgroup}: se apaga antes en la franja {window} ({what})",
	"template.loss_excluded": "{subgroup}: franja {window} desmarcada",
	"template.morning_evening": "Mañana y noche",
	"timed.custom": "Otro\xA0…",
	"timed.date": "Fecha",
	"timed.do_temporary": "Aplicar",
	"timed.ends_at": "Termina el {when}",
	"timed.for": "Durante",
	"timed.off": "Apagado",
	"timed.on": "Encendido",
	"timed.problem_duration_invalid": "Elige una duración.",
	"timed.problem_too_far": "Eso está demasiado lejos en el futuro.",
	"timed.problem_until_in_past": "Este momento está en el pasado.",
	"timed.problem_until_missing": "Elige una fecha y una hora.",
	"timed.state": "Conmutar",
	"timed.temporary_btn": "Encender/apagar temporalmente\xA0…",
	"timed.temporary_note": "Después se vuelve a aplicar el horario (o el estado anterior si el grupo no está controlado). Si alguien enciende o apaga un dispositivo a mano, el comando temporal termina solo para ese dispositivo.",
	"timed.temporary_title": "Temporalmente: {name}",
	"timed.time": "Hora",
	"timed.until": "O hasta un momento concreto",
	"timed.until_pick": "Hasta una fecha y hora",
	"toast.added": "Dispositivo añadido",
	"toast.archived": "Grupo archivado",
	"toast.cleared": "De vuelta al modo automático",
	"toast.created": "Grupo creado",
	"toast.deleted": "Grupo eliminado",
	"toast.device_added_draft": "Añadido: guarda para aplicarlo",
	"toast.duplicated": "Grupo duplicado",
	"toast.master_off": "Modo automático en pausa",
	"toast.master_on": "Modo automático reanudado",
	"toast.moved": "Dispositivo movido",
	"toast.names_reset": "Nombres de la decoración borrados",
	"toast.removed": "Dispositivo quitado",
	"toast.replaced": "Dispositivo sustituido",
	"toast.restored": "Grupo restaurado",
	"toast.restored_config": "Estado restaurado",
	"toast.saved": "Guardado",
	"toast.season_ended": "Temporada terminada",
	"toast.season_started": "Temporada iniciada",
	"toast.switched_off": "Apagado",
	"toast.switched_on": "Encendido",
	"toast.template_applied": "Plantilla aplicada: las franjas se han sustituido.",
	"toast.template_saved": "Plantilla guardada",
	"toast.temporary": "Comando temporal establecido",
	"tour.choose": "¿Te enseño cómo funciona?",
	"tour.demo_banner": "Modo demostración: no se guarda ni se conmuta nada",
	"tour.demo_note": "Modo demostración: no se ha cambiado nada.",
	"tour.done": "Hecho",
	"tour.end": "Salir",
	"tour.idea1": "La decoración va y viene, tus ajustes se quedan.",
	"tour.idea1_title": "La decoración va y viene",
	"tour.idea2": "Tú decides cuándo se enciende cada decoración; el grupo hace el resto, también tras un reinicio o un corte de la red inalámbrica.",
	"tour.idea2_title": "Tú dices cuándo",
	"tour.idea3": "Si algo no se enciende, al lado pone por qué.",
	"tour.idea3_title": "Siempre un motivo",
	"tour.later": "Más tarde",
	"tour.long": "Recorrido detallado (14 pasos)",
	"tour.s_archive": "Los grupos archivados nunca encienden ni apagan nada y liberan sus dispositivos para otros grupos.",
	"tour.s_archive_title": "El archivo",
	"tour.s_automation": "Desactívalo para pausar el grupo. Los comandos directos siguen funcionando.",
	"tour.s_automation_title": "Modo automático de un grupo",
	"tour.s_dashboard": "Para las demás personas de la casa basta un panel normal con los interruptores de los grupos y el estado, sin derechos de administrador.",
	"tour.s_dashboard_title": "Paneles",
	"tour.s_editor": "En «Cuándo», configura un color y un brillo fijos o un cambio gradual para cada luz dentro de una franja horaria.",
	"tour.s_editor_title": "El editor de grupos",
	"tour.s_groups": "Activa o desactiva aquí el modo automático de cada grupo. Toca el nombre para editar el grupo.",
	"tour.s_groups_title": "Grupos",
	"tour.s_help": "Con este botón vuelves a abrir la introducción cuando quieras.",
	"tour.s_help_title": "Ayuda",
	"tour.s_history": "Todo lo que han decidido los grupos, también las conmutaciones omitidas.",
	"tour.s_history_title": "Historial",
	"tour.s_manual": "Si alguien enciende o apaga un dispositivo a mano, se respeta ese estado hasta la siguiente conmutación prevista para ese dispositivo.",
	"tour.s_manual_title": "Modo manual",
	"tour.s_names": "Da a cada enchufe un nombre temporal como “Estrellas de la ventana”. En el editor se restablecen por grupo.",
	"tour.s_names_title": "Nombres de la decoración",
	"tour.s_overview": "Consulta una programación por grupo y los avisos más importantes.",
	"tour.s_overview_title": "La vista general",
	"tour.s_search": "Encuentra un dispositivo y mira a qué grupo pertenece.",
	"tour.s_search_title": "Buscar",
	"tour.s_season": "Al acabar la Navidad, termina la temporada: los modos automáticos se pausan y los nombres de la decoración se borran. El año que viene, vuelve a iniciarla.",
	"tour.s_season_title": "Terminar e iniciar una temporada",
	"tour.s_statusline": "Las notificaciones te indican, por ejemplo, qué dispositivos están inaccesibles.",
	"tour.s_statusline_title": "La línea de estado",
	"tour.s_temporary": "Este interruptor enciende o apaga el grupo durante un tiempo o hasta una hora concreta. Después vuelve el horario. Si el modo automático está desactivado, solo enciende y apaga.",
	"tour.s_temporary_title": "Encender o apagar temporalmente",
	"tour.s_timebar": "La barra muestra cuándo está previsto que el grupo esté encendido.",
	"tour.s_timebar_title": "La barra de 24 horas",
	"tour.short": "Recorrido corto (5 pasos)",
	"tour.step": "Paso {n} de {total}",
	"tour.title": "Introducción",
	"winskip.other": "otro motivo",
	"winskip.out_of_season": "fuera de temporada",
	"winskip.sun_event_missing": "ese día no se produce el evento solar necesario",
	"winskip.weekday": "no en este día de la semana",
	"winskip.window_empty": "el final no es posterior al inicio",
	"winskip.window_invalid": "los límites se contradicen",
	"winskip.window_too_long": "la franja duraría más de 24 horas"
}, yi = /* @__PURE__ */ t({ default: () => bi }), bi = {
	"archive.auto_on": "Activer tout de suite le mode automatique",
	"archive.blocked_note": "{n, plural, one {Résolvez d’abord # conflit.} many {Résolvez d’abord # conflits.} other {Résolvez d’abord # conflits.}}",
	"archive.conflict_in": "{device} est dans {group}",
	"archive.conflict_via": "(par {device})",
	"archive.conflicts_title": "{n, plural, one {Bloqué : # appareil est déjà dans un groupe actif} many {Bloqué : # appareils sont déjà dans des groupes actifs} other {Bloqué : # appareils sont déjà dans des groupes actifs}}",
	"archive.devices": "{n, plural, one {# appareil} many {# appareils} other {# appareils}}",
	"archive.empty": "Les archives sont vides.",
	"archive.keep": "Garder",
	"archive.missing_title": "{n, plural, one {# appareil n’existe plus dans Home Assistant} many {# appareils n’existent plus dans Home Assistant} other {# appareils n’existent plus dans Home Assistant}}",
	"archive.move_here": "Déplacer ici",
	"archive.move_marked": "Sera déplacé ici lors de la restauration (retiré de l’autre groupe sans être éteint).",
	"archive.preview_none": "Aucune commutation immédiate.",
	"archive.preview_off": "Aucune commutation – le mode automatique reste désactivé jusqu’à ce que vous l’activiez.",
	"archive.preview_title": "Commutation immédiate :",
	"archive.remove": "Retirer",
	"archive.remove_there": "Retirer de l’autre groupe",
	"archive.restore": "Restaurer",
	"archive.restore_note": "Les anciennes pauses, les modes manuels et les commandes temporaires ne sont jamais réactivés.",
	"archive.restore_title": "Restaurer {name}",
	"archive.since": "depuis le {date}",
	"archive.title": "Archives ({n})",
	"archive.will_keep": "Reste dans le groupe et apparaît comme manquant.",
	"archive.will_remove": "Sera retiré après la restauration.",
	"archive.will_replace": "Sera remplacé par {name} après la restauration.",
	"chain.controlled": "Le groupe est piloté (interrupteur, mode automatique, pause, saison)",
	"chain.early_end": "Fin anticipée du sous-groupe non atteinte",
	"chain.exists": "L’appareil existe dans Home Assistant",
	"chain.manual": "Pas de mode manuel",
	"chain.on": "Sinon allumé",
	"chain.presence": "La présence le permet",
	"chain.temporary": "Pas de commande temporaire",
	"chain.window": "Dans une plage horaire",
	"check.duplicate_id": "Un identifiant est utilisé plusieurs fois.",
	"check.early_end_later_than_group": "Un sous-groupe ne peut pas finir plus tard que le groupe.",
	"check.early_off_never_effective": "« Éteindre plus tôt » ne tombe jamais dans une plage horaire et ne s’applique donc jamais.",
	"check.early_off_without_time": "« Éteindre plus tôt si quelqu’un est là » nécessite une heure.",
	"check.end_before_start": "La fin de la saison précède son début.",
	"check.group_archived": "Le groupe est archivé.",
	"check.invalid": "Réglage non valide.",
	"check.invalid_anchor": "La date de référence de la saison n’est pas valide.",
	"check.invalid_day": "Ce mois ne comporte pas ce jour (saison).",
	"check.invalid_entity": "Seuls les interrupteurs et les lumières peuvent être des appareils de déco.",
	"check.invalid_id": "ID de groupe non valide.",
	"check.invalid_interval": "L’intervalle entre les commutations n’est pas valide (pour l’allumage comme pour l’extinction).",
	"check.invalid_month": "Le mois de la saison n’est pas valide.",
	"check.invalid_time": "Saisissez les heures sans fuseau horaire.",
	"check.invalid_weekdays": "Choisissez au moins un jour de la semaine.",
	"check.light_profile_needs_light": "Les profils d'éclairage ne sont disponibles que pour les lumières.",
	"check.light_profile_unknown_member": "Le profil d'éclairage fait référence à un appareil inconnu.",
	"check.longer_than_a_year": "La saison dure plus d’un an.",
	"check.member_conflict": "Un appareil est déjà dans un autre groupe actif.",
	"check.negative_jitter": "Le décalage aléatoire ne peut pas être négatif.",
	"check.not_before_after_not_after": "« Au plus tôt » est après « au plus tard ».",
	"check.offset_too_large": "Le décalage en jours de la saison est trop grand.",
	"check.other": "Réglage non valide.",
	"check.out_of_range": "Une valeur numérique est hors de la plage autorisée.",
	"check.own_entity": "Les interrupteurs de Decor Scheduler lui-même ne peuvent pas être des appareils de déco.",
	"check.presence_without_source": "La règle de présence n’a pas de source.",
	"check.schema": "Saisie non valide.",
	"check.stale_revision": "La configuration a été modifiée entre-temps. Veuillez recharger.",
	"check.unknown_subgroup": "Un appareil renvoie à un sous-groupe qui n’existe pas.",
	"check.unknown_window": "Un sous-groupe renvoie à une plage horaire qui n’existe pas.",
	"check.window_never_valid": "Cette plage horaire est ignorée chaque jour (la fin n’est jamais après le début).",
	"common.back": "Retour",
	"common.cancel": "Annuler",
	"common.close": "Fermer",
	"common.loading": "Chargement\xA0…",
	"common.minus1": "1 de moins",
	"common.minus30s": "30 secondes de moins",
	"common.minus5": "5 minutes de moins",
	"common.next": "Suivant",
	"common.plus1": "1 de plus",
	"common.plus30s": "30 secondes de plus",
	"common.plus5": "5 minutes de plus",
	"common.undo": "Annuler",
	"create.do": "Créer le groupe",
	"create.template": "Modèle",
	"date.advent_1": "1er dimanche de l’Avent",
	"date.day": "Jour",
	"date.days": "jours",
	"date.easter_sunday": "Dimanche de Pâques",
	"date.fixed": "Date fixe",
	"date.month": "Mois",
	"device.actions": "Actions",
	"device.chain": "Chaîne de décision actuelle",
	"device.clear": "Retour au mode automatique",
	"device.control": "Pilotage : {value}",
	"device.controlled": "le groupe est piloté",
	"device.events": "Événements du {date}",
	"device.in_archive": "Seulement dans les archives : {group}",
	"device.missing_hint": "Cet appareil n’existe plus dans Home Assistant. Remplacez-le par un nouveau (le nom, le sous-groupe et la position sont conservés) ou retirez-le.",
	"device.no_events": "Aucun événement ce jour-là.",
	"device.open": "Ouvrir les détails de {name}",
	"device.remove": "Retirer du groupe",
	"device.turn_off": "Éteindre maintenant",
	"device.turn_on": "Allumer maintenant",
	"device.unassigned": "Cet appareil n’est dans aucun groupe actif.",
	"device.week": "7 derniers jours",
	"discard.leave": "Abandonner",
	"discard.stay": "Continuer à modifier",
	"discard.text": "Vos modifications de ce groupe ne sont pas encore enregistrées.",
	"discard.title": "Abandonner les modifications ?",
	"edge.clock": "Heure",
	"edge.not_after": "Au plus tard",
	"edge.not_before": "Au plus tôt",
	"edge.sunrise": "Lever du soleil",
	"edge.sunset": "Coucher du soleil",
	"edge.time": "Heure",
	"editor.add": "Ajouter",
	"editor.add_devices": "Appareils",
	"editor.add_subgroup": "Sous-groupe",
	"editor.add_window": "Plage horaire",
	"editor.advanced": "Afficher les réglages avancés",
	"editor.already_here": "déjà ici",
	"editor.as_text": "Afficher en texte",
	"editor.clear_all": "Tout remettre en mode automatique",
	"editor.computed": "= {start}–{end} aujourd’hui",
	"editor.decor_name": "Nom de déco",
	"editor.device_missing": "n’existe plus dans Home Assistant",
	"editor.devices": "Appareils ({n})",
	"editor.devices_n": "{n, plural, one {# appareil} many {# appareils} other {# appareils}}",
	"editor.discard": "Abandonner",
	"editor.early_at": "À une heure ou selon le soleil",
	"editor.early_before_end": "Minutes avant la fin du groupe",
	"editor.early_end": "Éteint plus tôt",
	"editor.early_none": "Non",
	"editor.end": "Fin",
	"editor.end_next_day": "Fin le lendemain",
	"editor.errors": "{n, plural, one {# problème} many {# problèmes} other {# problèmes}} – enregistrement impossible pour l’instant",
	"editor.help_devices": "Les prises et lumières de ce groupe. Nom de déco = nom temporaire pour cette saison (le nom dans Home Assistant reste). Un appareil ne peut être que dans un seul groupe actif – « Déplacer ici » le reprend. « Remplacer » échange une prise défectueuse et garde le nom, le sous-groupe et la position.",
	"editor.help_how": "Comment les appareils commutent au début et à la fin d’une plage : tous en même temps, l’un après l’autre ou dans un ordre aléatoire avec des pauses. Utile pour les réseaux radio faibles.",
	"editor.help_of": "Aide : {name}",
	"editor.help_presence": "La présence est facultative : seulement quand quelqu’un est là, ou éteindre plus tôt quand quelqu’un est là. Sans données de présence, seul l’horaire s’applique.",
	"editor.help_preview": "Ce que le groupe fera aujourd’hui, demain ou dans les 7 prochains jours avec les réglages actuels (même non enregistrés).",
	"editor.help_subgroups": "Parties du groupe avec leurs propres règles : désélectionner des plages, éteindre plus tôt, présence propre. Attribuez les appareils plus haut, sous « Appareils ». L’horaire n’allume jamais le sous-groupe en dehors des plages du groupe.",
	"editor.help_when": "Plages horaires pendant lesquelles la déco est allumée : heure fixe ou lever/coucher du soleil ± minutes, si besoin seulement certains jours de la semaine. Les modèles remplacent toutes les plages. La saison limite chaque année tout le groupe à une période.",
	"editor.how": "Comment",
	"editor.impact": "{n, plural, one {À l’enregistrement, # appareil est aussitôt remis en phase avec l’horaire} many {À l’enregistrement, # appareils sont aussitôt remis en phase avec l’horaire} other {À l’enregistrement, # appareils sont aussitôt remis en phase avec l’horaire}}",
	"editor.main_part": "Groupe principal",
	"editor.move_down": "Descendre",
	"editor.move_here": "Déplacer ici",
	"editor.move_up": "Monter",
	"editor.name": "Nom",
	"editor.names_reset": "Réinitialiser les noms de déco\xA0…",
	"editor.names_reset_do": "Supprimer les noms",
	"editor.names_reset_text": "{n, plural, one {# nom sera supprimé.} many {# noms seront supprimés.} other {# noms seront supprimés.}} Rien n’est commuté.",
	"editor.no_devices": "Pas encore d’appareils",
	"editor.not_found": "Ce groupe n’existe pas.",
	"editor.occasion": "Occasion",
	"editor.off": "Éteint",
	"editor.on": "Allumé",
	"editor.presence": "Présence",
	"editor.presence_inherit": "Comme le groupe",
	"editor.presence_none": "Aucune",
	"editor.presence_own": "Réglage propre",
	"editor.preview": "Aperçu du jour",
	"editor.preview_day_none": "Rien de prévu.",
	"editor.preview_none": "Rien de prévu aujourd’hui",
	"editor.preview_sticky": "Aujourd’hui : allumage {on} · extinction {off}",
	"editor.preview_today": "Aujourd’hui",
	"editor.preview_tomorrow": "Demain",
	"editor.preview_week": "7 jours",
	"editor.pv_off": "{what} : extinction",
	"editor.pv_on": "{what} : allumage",
	"editor.reload": "Recharger",
	"editor.remote_changed": "Ce groupe a été modifié ailleurs. Vos modifications ne sont pas encore enregistrées.",
	"editor.remove_device": "Retirer {name}",
	"editor.remove_subgroup_of": "Supprimer le sous-groupe {name}",
	"editor.remove_window": "Supprimer la plage",
	"editor.save": "Enregistrer",
	"editor.save_bar": "Enregistrer",
	"editor.season": "Seulement à une période de l’année",
	"editor.season_from": "Du (inclus)",
	"editor.season_hint": "Se répète automatiquement chaque année.",
	"editor.season_on": "saison",
	"editor.season_suggest": "Utiliser la suggestion pour cette occasion",
	"editor.season_title": "Période de l’année",
	"editor.season_to": "Au (inclus)",
	"editor.start": "Début",
	"editor.sub_assign": "Attribuer des appareils",
	"editor.sub_assign_hint": "Aucun appareil pour l’instant. Attribuez les appareils plus haut, sous « Appareils » : choisissez le sous-groupe de chaque appareil.",
	"editor.sub_auto_hint": "Désactivé : le mode automatique ne commute plus aucun appareil de ce sous-groupe, même aux heures du groupe principal. La commande à la main reste possible.",
	"editor.sub_auto_now": "Effet immédiat, sans enregistrer.",
	"editor.sub_auto_on": "Allumer et éteindre les appareils automatiquement",
	"editor.sub_auto_unsaved": "Disponible une fois le sous-groupe enregistré.",
	"editor.sub_general": "Nom et appareils",
	"editor.sub_no_rules": "aucune règle propre",
	"editor.sub_rules_hint": "Désactivé : les règles propres à ce sous-groupe (plages, extinction anticipée, présence) sont ignorées et ses appareils suivent exactement le groupe principal. Les règles restent enregistrées.",
	"editor.sub_rules_ignored": "Règles ignorées",
	"editor.sub_rules_on": "Appliquer ses propres règles",
	"editor.sub_without": "sans {windows}",
	"editor.subgroup": "Sous-groupe",
	"editor.subgroup_name": "Nom du sous-groupe",
	"editor.subgroup_presence": "Présence du sous-groupe",
	"editor.subgroup_unnamed": "Sous-groupe",
	"editor.subgroup_windows": "Plages utilisées par ce sous-groupe",
	"editor.subgroups": "Sous-groupes ({n})",
	"editor.subgroups_empty_short": "Aucun – tout commute ensemble",
	"editor.subgroups_explain": "Les sous-groupes commutent avec le groupe et ne peuvent que restreindre – par exemple s’éteindre plus tôt ou avoir leur propre présence.",
	"editor.templates": "Modèles",
	"editor.unnamed": "Groupe sans nom",
	"editor.unsaved": "Modifications non enregistrées",
	"editor.weekdays": "Jours de la semaine",
	"editor.when": "Quand",
	"editor.when_none": "Pas encore de plage horaire",
	"editor.window_name": "Nom de la plage",
	"editor.window_skipped": "Plage ignorée aujourd’hui ({reason})",
	"editor.window_unnamed": "Plage",
	"error.device_conflict": "Un appareil est déjà dans un autre groupe actif.",
	"error.duration_or_until": "Indiquez une seule valeur : durée ou heure.",
	"error.entity_required": "Choisissez un appareil.",
	"error.error": "Une erreur s’est produite.",
	"error.group_archived": "Un groupe archivé ne peut pas être modifié. Restaurez-le d’abord.",
	"error.group_or_config": "Erreur interne : groupe ou brouillon manquant.",
	"error.invalid_config": "Les réglages ne sont pas valides.",
	"error.invalid_group": "Le groupe n’est pas valide.",
	"error.no_dawn": "Pas de lever du jour aujourd’hui (pas de lever du soleil).",
	"error.not_loaded": "Decor Scheduler n’est pas chargé.",
	"error.revision_required": "Erreur interne : état manquant. Veuillez recharger.",
	"error.same_group": "L’appareil est déjà dans ce groupe.",
	"error.stale_revision": "Ceci a été modifié entre-temps. Rechargez et réessayez.",
	"error.unauthorized": "Seuls les administrateurs peuvent faire cela.",
	"error.unknown_group": "Ce groupe n’existe plus. Veuillez recharger.",
	"error.unknown_history": "Cet état enregistré n’existe plus.",
	"error.unknown_member": "Cet appareil ne fait plus partie du groupe. Veuillez recharger.",
	"error.unknown_subgroup": "Ce sous-groupe n’existe plus. Veuillez recharger.",
	"error.unknown_template": "Ce modèle n’existe plus.",
	"error.until_in_past": "L’heure est dans le passé.",
	"exec.failed": "échec",
	"exec.pending": "en attente de confirmation",
	"exec.unavailable": "injoignable",
	"group.archive": "Archiver",
	"group.automation": "Mode automatique",
	"group.automation_of": "Mode automatique de {name}",
	"group.automation_off": "désactivé",
	"group.automation_on": "activé",
	"group.automation_paused": "en pause",
	"group.by_hand": "allumer ou éteindre à la main",
	"group.copy_name": "{name} (copie)",
	"group.count_on": "{on} sur {total} allumés",
	"group.delete": "Supprimer",
	"group.duplicate": "Dupliquer",
	"group.manual_of": "Allumer ou éteindre {name} à la main",
	"group.more": "Plus d’actions pour {name}",
	"group.next": "Prochaine commutation : {when}",
	"group.next_none": "Aucune commutation prévue",
	"group.now": "{state, select, on {Actuellement allumé} other {Actuellement éteint}}",
	"group.open": "Ouvrir le groupe {name}",
	"group.save_template": "Enregistrer comme modèle",
	"group.unreachable": "Injoignables : {n}",
	"groups.count": "{n, plural, one {# groupe} many {# groupes} other {# groupes}}",
	"groups.new": "Groupe",
	"groups.subtitle": "{groups, plural, one {# groupe actif} many {# groupes actifs} other {# groupes actifs}} · {occasions, plural, one {# occasion} many {# occasions} other {# occasions}}",
	"hist.action.baseline": "état initial",
	"hist.action.config_apply": "configuration appliquée",
	"hist.action.entity_renamed": "appareil renommé dans Home Assistant",
	"hist.action.group_archive": "groupe archivé",
	"hist.action.group_create": "groupe créé",
	"hist.action.group_delete": "groupe supprimé",
	"hist.action.group_duplicate": "groupe dupliqué",
	"hist.action.group_restore": "groupe restauré",
	"hist.action.group_update": "groupe modifié",
	"hist.action.member_add": "appareil ajouté",
	"hist.action.member_move": "appareil déplacé",
	"hist.action.member_remove": "appareil retiré",
	"hist.action.member_reorder": "ordre modifié",
	"hist.action.member_replace": "appareil remplacé",
	"hist.action.member_set": "appareil modifié",
	"hist.action.names_reset": "noms de déco réinitialisés",
	"hist.action.other": "modification",
	"hist.action.restore": "état antérieur restauré",
	"hist.action.season_end": "saison terminée",
	"hist.action.season_start": "saison démarrée",
	"hist.action.settings": "réglages modifiés",
	"hist.back_online": "Appareil de nouveau joignable",
	"hist.command": "{state, select, on {Allumé} off {Éteint} other {Commuté}} ({reason})",
	"hist.config": "Configuration modifiée : {action}",
	"hist.debounce": "L’appareil signale {state, select, on {allumé} off {éteint} other {un changement}} – brève attente pour voir si cela se confirme",
	"hist.external_ignored": "Commutation externe ignorée, le groupe n’est pas piloté ({source, select, user {utilisateur} automation {automatisation} other {sur l’appareil ou hors de HA}})",
	"hist.failed": "Échec de {state, select, on {l’allumage} off {l’extinction} other {la commutation}}",
	"hist.ha_start": "Home Assistant a démarré",
	"hist.ha_stop": "Home Assistant s’est arrêté",
	"hist.history_gap_offline": "Home Assistant était arrêté – les commutations manquées sont rattrapées",
	"hist.history_gap_unknown": "Home Assistant s’est arrêté de façon inattendue – durée d’arrêt inconnue, les commutations manquées sont rattrapées",
	"hist.manual_detected": "{state, select, on {Allumé} off {Éteint} other {Commuté}} de l’extérieur ({source, select, user {par un utilisateur} automation {par une automatisation} other {sur l’appareil ou hors de Home Assistant}}) – mode manuel",
	"hist.member_conflict": "Appareil dans deux groupes",
	"hist.not_reached": "Appareil injoignable ({reason})",
	"hist.offline": "Injoignable lors {state, select, on {de l’allumage} off {de l’extinction} other {de la commutation}} ({reason})",
	"hist.ov.absence_began": "plus personne n’est là",
	"hist.ov.dawn": "lever du soleil+30′",
	"hist.ov.early_off_time": "extinction anticipée",
	"hist.ov.max_48h": "après 48 heures",
	"hist.ov.switch_point": "prochain point de commutation",
	"hist.override_dropped": "Mode manuel abandonné, le groupe n’est pas piloté",
	"hist.override_ended": "Fin du mode manuel ({reason})",
	"hist.override_ended_plain": "Fin du mode manuel",
	"hist.override_expired_offline": "Le mode manuel a pris fin pendant que l’appareil était hors ligne",
	"hist.pause_ended": "Fin de la pause",
	"hist.presence.absent": "personne n’est là",
	"hist.presence.present": "quelqu’un est là",
	"hist.presence.unknown": "pas de données",
	"hist.presence_changed": "Présence : {from} → {to}",
	"hist.reason.added": "nouveau dans le groupe",
	"hist.reason.automation_on": "mode automatique activé",
	"hist.reason.back_online": "appareil de nouveau joignable",
	"hist.reason.clear_override": "retour au mode automatique",
	"hist.reason.config_saved": "réglages enregistrés",
	"hist.reason.dawn": "lever du soleil+30′",
	"hist.reason.direct": "commande directe",
	"hist.reason.early_off_time": "extinction anticipée",
	"hist.reason.echo_correction": "correction après retour d’état",
	"hist.reason.other": "autre raison",
	"hist.reason.pause_ended": "fin de la pause",
	"hist.reason.plan": "horaire",
	"hist.reason.presence": "présence",
	"hist.reason.reconcile": "remise en phase avec l’horaire",
	"hist.reason.release": "libération",
	"hist.reason.restored": "groupe restauré",
	"hist.reason.retry": "nouvel essai",
	"hist.reason.retry_dropped": "nouvel essai annulé",
	"hist.reason.season_end": "saison terminée",
	"hist.reason.temporary": "commande temporaire",
	"hist.reason.temporary_ended": "fin de « Temporaire »",
	"hist.reason.temporary_restore": "état avant « Temporaire »",
	"hist.release": "Libéré",
	"hist.skip.away": "personne n’est là",
	"hist.skip.early_end": "fin anticipée du sous-groupe",
	"hist.skip.early_off_present": "éteint plus tôt car quelqu’un est là",
	"hist.skip.manual": "mode manuel",
	"hist.skip.missing": "appareil manquant",
	"hist.skip.not_controlled": "le groupe n’est pas piloté actuellement",
	"hist.skip.not_today": "pas de plage horaire aujourd’hui",
	"hist.skip.on_schedule": "déjà conforme à l’horaire",
	"hist.skip.other": "autre raison",
	"hist.skip.retry_obsolete": "nouvel essai devenu inutile",
	"hist.skip.schedule": "l’horaire prévoit autre chose",
	"hist.skip.send_obsolete": "devenu inutile avant l’envoi",
	"hist.skip.temporary": "« Temporaire » est prioritaire",
	"hist.skip.window_excluded": "la plage horaire ne s’applique pas aujourd’hui",
	"hist.skipped": "{what, select, on {Allumage ignoré} off {Extinction ignorée} other {Commande ignorée}} – {reason}",
	"hist.temporary_dropped_offline": "Commande temporaire abandonnée, l’appareil était hors ligne",
	"hist.temporary_ended": "Fin de la commande temporaire",
	"hist.unavailable": "Appareil injoignable",
	"hist.waiting_stagger": "Attend son tour dans la séquence",
	"history.all_groups": "Tous les groupes",
	"history.config_only": "Seulement les modifications de configuration",
	"history.empty": "Rien d’enregistré pour l’instant.",
	"history.filter": "Filtre",
	"history.group": "Groupe",
	"history.only_deviations": "Seulement les écarts et les problèmes",
	"history.unknown_user": "inconnu",
	"legend.now": "maintenant {time}",
	"legend.soll": "allumage prévu",
	"light_profile.add": "Ajouter un éclairage…",
	"light_profile.add_point": "Ajouter un point",
	"light_profile.both": "Couleur et luminosité",
	"light_profile.brightness": "Luminosité uniquement",
	"light_profile.brightness_pct": "Luminosité (%)",
	"light_profile.color_only": "Couleur uniquement",
	"light_profile.controls": "Valeurs à contrôler",
	"light_profile.fixed": "Valeur fixe",
	"light_profile.help": "Sans profil d'éclairage, le programmateur se contente d'allumer et d'éteindre les lumières. Il ne modifie que les valeurs que vous sélectionnez. Un point définit une valeur fixe. Plusieurs points créent une variation progressive avec des mises à jour toutes les minutes.",
	"light_profile.none": "Marche/arrêt uniquement",
	"light_profile.point": "{percent} % de la plage",
	"light_profile.remove": "Supprimer le profil d'éclairage pour {name}",
	"light_profile.remove_point": "Supprimer le point : {point}",
	"light_profile.rgb": "Couleur",
	"light_profile.title": "Profils d'éclairage",
	"master.pause": "Tout mettre en pause",
	"master.pause_text": "Tant que l’interrupteur général est désactivé, rien n’est commuté automatiquement. Les commandes directes fonctionnent toujours. Les groupes gardent leurs réglages.",
	"master.paused": "en pause",
	"master.resume": "Reprendre",
	"master.resume_text": "Les appareils des groupes de nouveau pilotés sont aussitôt remis en phase avec leur horaire.",
	"master.running": "actif",
	"master.title": "Mode automatique (tous les groupes)",
	"names.none": "Aucun nom à supprimer dans ce périmètre.",
	"names.reset_subgroup": "Réinitialiser les noms de ce sous-groupe\xA0…",
	"names.scope": "Quels noms ?",
	"names.scope_group": "Tout le groupe",
	"names.scope_main": "Groupe principal seulement (sans sous-groupes)",
	"names.scope_member": "Un seul appareil",
	"names.scope_subgroup": "Sous-groupe {name}",
	"nav.groups": "Groupes",
	"nav.history": "Historique",
	"nav.overview": "Vue d’ensemble",
	"nav.search": "Recherche",
	"notice.conflict": "{device} est dans deux groupes actifs.",
	"notice.count": "{n, plural, one {# remarque} many {# remarques} other {# remarques}}",
	"notice.failed": "La commutation de {device} a échoué après plusieurs tentatives.",
	"notice.manual": "{device} a été commuté sur l’appareil ou hors de Home Assistant.",
	"notice.manual_automation": "{device} a été commuté par une autre automatisation.",
	"notice.missing": "{device} n’existe plus dans Home Assistant (groupe {group}).",
	"notice.more": "{n, plural, one {# de plus} many {# de plus} other {# de plus}}",
	"notice.none": "Rien à signaler.",
	"notice.offline": "{device} est injoignable – il sera allumé à son retour.",
	"notice.source": "Une source de présence est injoignable ({device}).",
	"notice.title": "Remarques",
	"occasion.fasching": "Carnaval",
	"occasion.feier": "Fête",
	"occasion.fruehling": "Printemps",
	"occasion.ganzjaehrig": "Toute l’année",
	"occasion.halloween": "Halloween",
	"occasion.herbst": "Automne",
	"occasion.ostern": "Pâques",
	"occasion.sommer": "Été",
	"occasion.sonstiges": "Autre",
	"occasion.weihnachten": "Noël",
	"occasion.winter": "Hiver",
	"overview.day_choice": "Choisir le jour",
	"overview.device_note": "{device} : {note}",
	"overview.empty_text": "Créez un groupe pour vos prises et lampes de déco, indiquez quand elles s’allument, et le groupe s’occupe du reste.",
	"overview.empty_title": "Pas encore de groupe de déco",
	"overview.group_plan": "Planning de {name} pour le {day}",
	"overview.hold": "{reason, select, master_off {Mode automatique désactivé pour tous les groupes} paused_until {Mode automatique en pause jusqu’à {until}} off_season {Hors saison} subgroup_paused {Mode automatique du sous-groupe désactivé} other {Mode automatique désactivé}}. Ici, uniquement marche ou arrêt, sans heure de fin.",
	"overview.master_off": "Le mode automatique est en pause : rien n’est commuté automatiquement.",
	"overview.no_devices": "Pas encore d’appareils dans ce groupe.",
	"overview.offline": "{device} est hors ligne.",
	"overview.only_noteworthy": "Points notables uniquement",
	"overview.part_manual": "Commuté à la main.",
	"overview.pick_day": "Choisir une date",
	"overview.plan_loading": "Chargement du planning…",
	"overview.plan_retry": "Impossible de charger le planning – réessayez",
	"overview.presence_effect": "La règle de présence influe sur les allumages et extinctions ce jour-là.",
	"overview.presence_future": "La présence peut modifier les allumages et extinctions. Son effet pour cette journée n’est pas encore connu.",
	"overview.presence_no_effect": "Pour cette journée, aucun effet de la règle de présence n’a encore été constaté.",
	"overview.presence_off": "{time} · {device} : commande d'extinction en raison de la règle de présence.",
	"overview.presence_on": "{time} · {device} : commande d'allumage déclenchée par la règle de présence.",
	"overview.presence_skipped": "{time} · {device} : action programmée ignorée en raison de la règle de présence.",
	"overview.sub_past": "{date} · rétrospective",
	"overview.sub_plan": "{date} · prévision seulement",
	"overview.sub_today": "{date} · aujourd’hui",
	"overview.temp_all": "Temporairement {state, select, on {allumé} other {éteint}} : prioritaire sur le mode automatique jusqu’à {until}.",
	"overview.temp_part": "{name} temporairement {state, select, on {allumé} other {éteint}} : prioritaire sur le mode automatique jusqu’à {until}.",
	"overview.temp_some": "Temporairement {state, select, on {allumé} other {éteint}} ({n, plural, one {# appareil} many {# appareils} other {# appareils}}) : prioritaire sur le mode automatique jusqu’à {until}.",
	"overview.today": "Aujourd’hui",
	"overview.tomorrow": "Demain",
	"overview.yesterday": "Hier",
	"panel.admin_only": "Seuls les administrateurs peuvent utiliser Decor Scheduler.",
	"panel.error": "Impossible de charger les données.",
	"panel.menu": "Ouvrir la barre latérale",
	"panel.retry": "Réessayer",
	"panel.title": "Déco",
	"pattern.and": "et",
	"pattern.between": "entre",
	"pattern.fixed": "Fixe",
	"pattern.interval": "Intervalle",
	"pattern.jitter": "Décalage aléatoire de l’heure de début ±",
	"pattern.like_on": "comme l’allumage",
	"pattern.off_like_on": "Éteindre comme à l’allumage",
	"pattern.random": "Ordre aléatoire",
	"pattern.random_interval": "Aléatoire",
	"pattern.reverse": "Inverser l’ordre à l’extinction",
	"pattern.sequential": "L’un après l’autre",
	"pattern.simultaneous": "Tous en même temps",
	"presence.absent_after": "Absent sans détection pendant",
	"presence.add_helper": "Entrée",
	"presence.add_motion": "Détecteur de mouvement / présence",
	"presence.add_tracker": "Personne / traceur",
	"presence.bedroom_hint": "Les simples détecteurs de mouvement ne voient pas les dormeurs – dans les chambres, utilisez une personne ou un détecteur de présence mmWave.",
	"presence.change": "Choisir l’entité : {name}",
	"presence.choose": "Choisir\xA0…",
	"presence.early_off_at": "Heure d’extinction anticipée",
	"presence.early_off_when_present": "Éteindre plus tôt si quelqu’un est là",
	"presence.early_off_when_present_hint": "À partir de l’heure choisie : quelqu’un est là → éteint ; personne → reste allumé jusqu’à la fin normale.",
	"presence.kind_helper": "Entrée",
	"presence.kind_motion": "Détecteur de mouvement / présence",
	"presence.kind_tracker": "Personne / traceur",
	"presence.more": "{n, plural, one {# autre résultat} many {# autres résultats} other {# autres résultats}} : affinez la recherche.",
	"presence.need_source": "Ajoutez au moins une source, sinon l’enregistrement est impossible.",
	"presence.none": "Peu importe",
	"presence.none_hint": "Seul l’horaire compte.",
	"presence.none_summary": "Peu importe",
	"presence.only_when_present": "Seulement si quelqu’un est là",
	"presence.only_when_present_hint": "Personne → éteint ; quelqu’un revient → rallumé.",
	"presence.present_when": "Signale une présence quand",
	"presence.remove_source_of": "Supprimer la source {name}",
	"presence.rule": "Règle",
	"presence.search": "Rechercher par nom ou entité",
	"presence.sources": "Sources (une seule suffit)",
	"presence.tracker_note": "Compte comme absent après au moins 10\xA0min hors de la maison.",
	"presence.when_off": "l’entrée est désactivée",
	"presence.when_on": "l’entrée est activée",
	"reason.away": "Éteint – personne n’est là (plage jusqu’à {until})",
	"reason.early_end": "Éteint – le sous-groupe finit plus tôt (plage jusqu’à {until})",
	"reason.early_off_present": "Éteint – quelqu’un est là après l’heure d’extinction anticipée (plage jusqu’à {until})",
	"reason.manual": "{state, select, on {Allumé} off {Éteint} other {–}} – {source, select, user {commuté à la main (dans Home Assistant)} automation {commuté par une automatisation (compte comme manuel)} other {commuté sur l’appareil ou hors de Home Assistant}} depuis {since}, valable jusqu’à {until}",
	"reason.missing": "Manquant – {entity} n’existe plus dans Home Assistant",
	"reason.not_controlled.master_off": "Non piloté – interrupteur général désactivé (mode automatique de tous les groupes en pause)",
	"reason.not_controlled.off_season": "Non piloté – hors saison (prochain début {until})",
	"reason.not_controlled.paused": "Non piloté – le mode automatique du groupe est en pause",
	"reason.not_controlled.paused_until": "Non piloté – en pause jusqu’à {until}",
	"reason.not_controlled.subgroup_paused": "Non piloté – le mode automatique du sous-groupe est en pause",
	"reason.not_today": "Éteint – pas de plage horaire aujourd’hui",
	"reason.on_schedule": "Allumé – plage horaire jusqu’à {until}",
	"reason.presence_unclear": "présence incertaine – l’horaire s’applique",
	"reason.schedule": "Éteint – hors des plages horaires",
	"reason.temporary": "{state, select, on {Allumé} off {Éteint} other {–}} – temporairement jusqu’à {until}",
	"reason.unknown": "Raison inconnue ({code})",
	"reason.window_excluded": "Éteint – cette plage horaire n’est pas utilisée par le sous-groupe",
	"release.archive_mode": "Mode d’archivage",
	"release.do_archive": "Archiver",
	"release.do_delete": "Supprimer",
	"release.do_remove-member": "Retirer",
	"release.res_already_off": "déjà éteint",
	"release.res_not_reached": "appareil injoignable",
	"release.res_sent": "extinction confirmée",
	"release.result": "Résultat par appareil",
	"release.text_archive": "Le groupe {name} cesse de commuter et libère ses appareils.",
	"release.text_delete": "Le groupe {name} est supprimé définitivement.",
	"release.text_remove-member": "{name} est retiré de ce groupe.",
	"release.title_archive": "Archiver {name}",
	"release.title_delete": "Supprimer {name}",
	"release.title_remove-member": "Retirer {name}",
	"release.turn_off": "Éteindre les appareils maintenant",
	"release.turn_off_hint": "Une seule commande sera envoyée aux appareils joignables ; il n’y aura pas de nouvel essai.",
	"release.with_devices": "Avec les appareils",
	"release.with_devices_hint": "La liste des appareils et les noms de déco restent enregistrés.",
	"release.without_devices": "Sans les appareils",
	"release.without_devices_hint": "Seuls les réglages sont conservés.",
	"replace.btn": "Remplacer\xA0…",
	"replace.btn_of": "Remplacer {name}",
	"replace.busy": "Déjà dans un groupe actif – retirez-le d’abord de l’autre groupe.",
	"replace.do": "Remplacer par celui-ci",
	"replace.hint": "Le nouvel appareil reprend le nom de déco, le sous-groupe et la position. Il ne doit être dans aucun autre groupe actif.",
	"replace.self": "Appareil actuel",
	"replace.title": "Remplacer {name}",
	"search.active": "Groupe actif",
	"search.also_archive": "Aussi dans les archives : {group}",
	"search.archive": "Seulement dans les archives",
	"search.assign_text": "Dans quel groupe mettre {device} ?",
	"search.blocked_by_groups": "Verrouillé : un membre de ce groupe HA est dans un autre groupe.",
	"search.free": "Non attribué",
	"search.hint": "Noms de déco, noms Home Assistant, pièces – y compris les anciens.",
	"search.none": "Aucun résultat.",
	"search.only_archive": "Seulement dans les archives : {group}",
	"search.placeholder": "Rechercher des appareils",
	"search.short": "Rechercher un appareil",
	"search.title": "Trouver un appareil",
	"search.to_group": "Vers le groupe\xA0…",
	"season.devices_on": "{n, plural, one {# appareil est allumé} many {# appareils sont allumés} other {# appareils sont allumés}}",
	"season.end": "Terminer la saison",
	"season.end_effect": "Met en pause le mode automatique et supprime les noms de déco des groupes choisis.",
	"season.end_title": "Terminer la saison : {occasion}",
	"season.has_own_season": "A sa propre saison et se met de toute façon en veille à partir du {date} ; terminer désactive le mode automatique, il ne redémarrera donc pas tout seul l’an prochain.",
	"season.none": "Aucun groupe correspondant.",
	"season.paused_hold": "Les groupes en pause gardent leurs appareils réservés. Pour les libérer, archivez le groupe.",
	"season.start": "Démarrer la saison",
	"season.start_effect": "Réactive le mode automatique pour remettre les appareils en phase avec l’horaire. Saisissez ensuite les noms de déco.",
	"season.start_title": "Démarrer la saison : {occasion}",
	"settings.changes": "{n, plural, one {# modification} many {# modifications} other {# modifications}}",
	"settings.dawn": "Règle du lever du jour",
	"settings.dawn_hint": "Les appareils allumés à la main en dehors de toutes les plages s’éteignent au lever du soleil +30\xA0min.",
	"settings.docs": "Documentation",
	"settings.echo": "Fenêtre d’écho",
	"settings.echo_hint": "Pendant cette durée après une commande de l’intégration, une réponse conforme de l’appareil compte comme confirmation et non comme commutation à la main. À augmenter pour les appareils lents.",
	"settings.group_removed": "groupe supprimé",
	"settings.history_days": "Historique (jours)",
	"settings.history_days_hint": "Durée de conservation des commutations et des modifications dans l’historique. Les entrées plus anciennes sont supprimées.",
	"settings.no_changes": "aucune modification",
	"settings.restore": "Restaurer cet état",
	"settings.restore_affects": "Commutation immédiate : {devices}",
	"settings.restore_affects_none": "Aucun appareil ne commute immédiatement.",
	"settings.restore_errors": "Impossible de restaurer cet état :",
	"settings.restore_removes": "Groupes qui seront supprimés :",
	"settings.restore_runtime": "Les pauses, le mode manuel et les commandes temporaires ne sont jamais restaurés.",
	"settings.restore_skipped": "Ignorés (archivés – restaurer depuis les archives) :",
	"settings.restore_stale": "La configuration a changé entre-temps – aperçu mis à jour.",
	"settings.restore_text": "Restaurer l’état du {time} : {summary}",
	"settings.settle": "Temps de stabilisation après démarrage",
	"settings.settle_hint": "Temps d’attente après un redémarrage de Home Assistant, pour que tous les appareils puissent se signaler. Ensuite, le mode automatique se recale sur l’horaire.",
	"settings.state_off": "désactivé",
	"settings.state_on": "activé",
	"settings.title": "Paramètres",
	"settings.tour": "Introduction et visite guidée",
	"settings.undo": "Annuler des modifications",
	"settings.undo_empty": "Aucun état antérieur.",
	"status.away": "Éteint – personne n’est là",
	"status.early_off": "Éteint plus tôt – quelqu’un est là",
	"status.manual_off": "Manuel (éteint)",
	"status.manual_on": "Manuel (allumé)",
	"status.no_devices": "Aucun appareil",
	"status.not_today": "Pas de plage aujourd’hui",
	"status.off_schedule": "Éteint",
	"status.off_season": "Hors saison",
	"status.on_schedule": "Allumé",
	"status.partly_manual": "Partiellement manuel",
	"status.paused": "En pause",
	"status.problem": "Problème",
	"status.switching": "Commutation en cours",
	"status.temporary": "Temporaire",
	"template.all_night": "Toute la nuit",
	"template.apply": "Appliquer le modèle",
	"template.ask_text": "{n, plural, one {Les plages seront remplacées. Ce réglage d’un sous-groupe ne s’applique plus :} many {Les plages seront remplacées. Ces # réglages de sous-groupes ne s’appliquent plus :} other {Les plages seront remplacées. Ces # réglages de sous-groupes ne s’appliquent plus :}}",
	"template.ask_title": "Appliquer le modèle {name} ?",
	"template.ask_undo": "Vous pouvez l’annuler tant que vous n’avez pas enregistré.",
	"template.custom": "Personnalisé",
	"template.early_before": "{n}\xA0min avant la fin du groupe",
	"template.evening": "Le soir",
	"template.loss_early": "{subgroup} : s’éteint plus tôt dans la plage {window} ({what})",
	"template.loss_excluded": "{subgroup} : plage {window} désélectionnée",
	"template.morning_evening": "Matin et soir",
	"timed.custom": "Autre\xA0…",
	"timed.date": "Date",
	"timed.do_temporary": "Appliquer",
	"timed.ends_at": "Se termine le {when}",
	"timed.for": "Pendant",
	"timed.off": "Éteint",
	"timed.on": "Allumé",
	"timed.problem_duration_invalid": "Choisissez une durée.",
	"timed.problem_too_far": "C’est trop loin dans le futur.",
	"timed.problem_until_in_past": "Ce moment est dans le passé.",
	"timed.problem_until_missing": "Choisissez une date et une heure.",
	"timed.state": "Commuter",
	"timed.temporary_btn": "Marche/arrêt temporaire …",
	"timed.temporary_note": "Ensuite, l’horaire s’applique de nouveau (ou l’état précédent si le groupe n’est pas piloté). Commuter l’appareil à la main y met fin pour cet appareil.",
	"timed.temporary_title": "Temporairement : {name}",
	"timed.time": "Heure",
	"timed.until": "Ou jusqu’à un moment précis",
	"timed.until_pick": "Jusqu’à une date et une heure",
	"toast.added": "Appareil ajouté",
	"toast.archived": "Groupe archivé",
	"toast.cleared": "Retour au mode automatique",
	"toast.created": "Groupe créé",
	"toast.deleted": "Groupe supprimé",
	"toast.device_added_draft": "Ajouté – enregistrez pour appliquer",
	"toast.duplicated": "Groupe dupliqué",
	"toast.master_off": "Mode automatique en pause",
	"toast.master_on": "Mode automatique repris",
	"toast.moved": "Appareil déplacé",
	"toast.names_reset": "Noms de déco supprimés",
	"toast.removed": "Appareil retiré",
	"toast.replaced": "Appareil remplacé",
	"toast.restored": "Groupe restauré",
	"toast.restored_config": "État restauré",
	"toast.saved": "Enregistré",
	"toast.season_ended": "Saison terminée",
	"toast.season_started": "Saison démarrée",
	"toast.switched_off": "Éteint",
	"toast.switched_on": "Allumé",
	"toast.template_applied": "Modèle appliqué – les plages ont été remplacées.",
	"toast.template_saved": "Modèle enregistré",
	"toast.temporary": "Commande temporaire définie",
	"tour.choose": "Une visite guidée ?",
	"tour.demo_banner": "Mode démo – rien n’est enregistré ni commuté",
	"tour.demo_note": "Mode démo : rien n’a été modifié.",
	"tour.done": "Terminé",
	"tour.end": "Quitter",
	"tour.idea1": "La déco va et vient, vos réglages restent.",
	"tour.idea1_title": "La déco va et vient",
	"tour.idea2": "Vous choisissez quand s’allume chaque déco – le groupe fait le reste, même après un redémarrage ou une panne radio.",
	"tour.idea2_title": "Vous dites quand",
	"tour.idea3": "Si quelque chose ne s’allume pas, la raison est indiquée juste à côté.",
	"tour.idea3_title": "Toujours une raison",
	"tour.later": "Plus tard",
	"tour.long": "Visite détaillée (14 étapes)",
	"tour.s_archive": "Les groupes archivés ne commandent jamais rien et libèrent leurs appareils pour d’autres groupes.",
	"tour.s_archive_title": "Les archives",
	"tour.s_automation": "Désactivez-le pour mettre le groupe en pause. Les commandes directes fonctionnent toujours.",
	"tour.s_automation_title": "Mode automatique d’un groupe",
	"tour.s_dashboard": "Pour les autres personnes de la maison, un tableau de bord normal avec les interrupteurs des groupes et le statut suffit – sans droits d’administrateur.",
	"tour.s_dashboard_title": "Tableaux de bord",
	"tour.s_editor": "Sous « Quand », définissez une couleur et une luminosité fixes ou une variation progressive pour chaque luminaire au cours d’une plage horaire.",
	"tour.s_editor_title": "L’éditeur de groupe",
	"tour.s_groups": "Activez ou désactivez ici le mode automatique de chaque groupe. Touchez son nom pour modifier le groupe.",
	"tour.s_groups_title": "Groupes",
	"tour.s_help": "Rouvrez l’introduction à tout moment avec ce bouton.",
	"tour.s_help_title": "Aide",
	"tour.s_history": "Tout ce que les groupes ont décidé, y compris les commutations ignorées.",
	"tour.s_history_title": "Historique",
	"tour.s_manual": "Si quelqu’un allume ou éteint un appareil à la main, son état est conservé jusqu’à la prochaine commutation prévue pour cet appareil.",
	"tour.s_manual_title": "Mode manuel",
	"tour.s_names": "Donnez à chaque prise un nom temporaire comme « Étoiles de fenêtre ». L’éditeur permet de les réinitialiser par groupe.",
	"tour.s_names_title": "Noms de déco",
	"tour.s_overview": "Consultez le planning de chaque groupe et les principales alertes.",
	"tour.s_overview_title": "La vue d’ensemble",
	"tour.s_search": "Trouvez un appareil et voyez à quel groupe il appartient.",
	"tour.s_search_title": "Recherche",
	"tour.s_season": "À la fin de Noël, terminez la saison : les modes automatiques se mettent en pause et les noms de déco sont supprimés. L’année suivante, redémarrez-la.",
	"tour.s_season_title": "Terminer et démarrer une saison",
	"tour.s_statusline": "Des notifications vous indiquent, par exemple, quels appareils sont inaccessibles.",
	"tour.s_statusline_title": "La ligne d’état",
	"tour.s_temporary": "Cet interrupteur allume ou éteint le groupe pour une durée donnée ou jusqu’à une heure précise. Ensuite, retour à l’horaire. Si le mode automatique est désactivé, il allume ou éteint simplement.",
	"tour.s_temporary_title": "Allumer ou éteindre temporairement",
	"tour.s_timebar": "La barre indique quand le groupe doit être allumé.",
	"tour.s_timebar_title": "La barre de 24 heures",
	"tour.short": "Visite rapide (5 étapes)",
	"tour.step": "Étape {n} sur {total}",
	"tour.title": "Introduction",
	"winskip.other": "autre raison",
	"winskip.out_of_season": "hors saison",
	"winskip.sun_event_missing": "l’événement solaire nécessaire n’a pas lieu ce jour-là",
	"winskip.weekday": "pas ce jour de la semaine",
	"winskip.window_empty": "la fin n’est pas après le début",
	"winskip.window_invalid": "les limites se contredisent",
	"winskip.window_too_long": "la plage durerait plus de 24 heures"
}, xi = /* @__PURE__ */ t({ default: () => Si }), Si = {
	"archive.auto_on": "Attiva subito la modalità automatica",
	"archive.blocked_note": "{n, plural, one {Risolvi prima # conflitto.} many {Risolvi prima # conflitti.} other {Risolvi prima # conflitti.}}",
	"archive.conflict_in": "{device} è in {group}",
	"archive.conflict_via": "(tramite {device})",
	"archive.conflicts_title": "{n, plural, one {Bloccato: # dispositivo è già in un gruppo attivo} many {Bloccato: # dispositivi sono già in gruppi attivi} other {Bloccato: # dispositivi sono già in gruppi attivi}}",
	"archive.devices": "{n, plural, one {# dispositivo} many {# dispositivi} other {# dispositivi}}",
	"archive.empty": "L’archivio è vuoto.",
	"archive.keep": "Mantieni",
	"archive.missing_title": "{n, plural, one {# dispositivo non esiste più in Home Assistant} many {# dispositivi non esistono più in Home Assistant} other {# dispositivi non esistono più in Home Assistant}}",
	"archive.move_here": "Sposta qui",
	"archive.move_marked": "Verrà spostato qui al ripristino (rimosso dall’altro gruppo senza spegnerlo).",
	"archive.preview_none": "Nessuna commutazione immediata.",
	"archive.preview_off": "Nessuna commutazione: la modalità automatica resta disattivata finché non la attivi.",
	"archive.preview_title": "Commutazione immediata:",
	"archive.remove": "Rimuovi",
	"archive.remove_there": "Rimuovi dall’altro gruppo",
	"archive.restore": "Ripristina",
	"archive.restore_note": "Vecchie pause, modalità manuali e comandi temporanei non vengono mai riattivati.",
	"archive.restore_title": "Ripristina {name}",
	"archive.since": "dal {date}",
	"archive.title": "Archivio ({n})",
	"archive.will_keep": "Resta nel gruppo e viene mostrato come mancante.",
	"archive.will_remove": "Verrà rimosso dopo il ripristino.",
	"archive.will_replace": "Verrà sostituito da {name} dopo il ripristino.",
	"chain.controlled": "Il gruppo è controllato (interruttore, modalità automatica, pausa, stagione)",
	"chain.early_end": "Fine anticipata del sottogruppo non raggiunta",
	"chain.exists": "Il dispositivo esiste in Home Assistant",
	"chain.manual": "Nessuna modalità manuale",
	"chain.on": "Altrimenti acceso",
	"chain.presence": "La presenza lo consente",
	"chain.temporary": "Nessun comando temporaneo",
	"chain.window": "Dentro una fascia oraria",
	"check.duplicate_id": "Un ID è usato più di una volta.",
	"check.early_end_later_than_group": "Un sottogruppo non può finire più tardi del gruppo.",
	"check.early_off_never_effective": "“Spegni prima” non cade mai in una fascia oraria e quindi non si applica mai.",
	"check.early_off_without_time": "“Spegni prima se c’è qualcuno in casa” richiede un orario.",
	"check.end_before_start": "La stagione finisce prima di iniziare.",
	"check.group_archived": "Il gruppo è archiviato.",
	"check.invalid": "Impostazione non valida.",
	"check.invalid_anchor": "La data di riferimento della stagione non è valida.",
	"check.invalid_day": "Questo mese non ha quel giorno (stagione).",
	"check.invalid_entity": "Solo interruttori e luci possono essere dispositivi decorativi.",
	"check.invalid_id": "ID gruppo non valido.",
	"check.invalid_interval": "L’intervallo tra le commutazioni non è valido (sia per l’accensione sia per lo spegnimento).",
	"check.invalid_month": "Il mese della stagione non è valido.",
	"check.invalid_time": "Inserisci gli orari senza fuso orario.",
	"check.invalid_weekdays": "Scegli almeno un giorno della settimana.",
	"check.light_profile_needs_light": "I profili di illuminazione sono disponibili solo per le luci.",
	"check.light_profile_unknown_member": "Il profilo di illuminazione fa riferimento a un dispositivo sconosciuto.",
	"check.longer_than_a_year": "La stagione dura più di un anno.",
	"check.member_conflict": "Un dispositivo è già in un altro gruppo attivo.",
	"check.negative_jitter": "La variazione casuale non può essere negativa.",
	"check.not_before_after_not_after": "“Non prima di” è dopo “non dopo”.",
	"check.offset_too_large": "Lo scostamento in giorni della stagione è troppo grande.",
	"check.other": "Impostazione non valida.",
	"check.out_of_range": "Un valore numerico è fuori dall’intervallo consentito.",
	"check.own_entity": "Gli interruttori di Decor Scheduler stesso non possono essere dispositivi decorativi.",
	"check.presence_without_source": "Manca una fonte per la regola di presenza.",
	"check.schema": "Inserimento non valido.",
	"check.stale_revision": "La configurazione è stata modificata nel frattempo. Ricarica.",
	"check.unknown_subgroup": "Un dispositivo fa riferimento a un sottogruppo che non esiste.",
	"check.unknown_window": "Un sottogruppo fa riferimento a una fascia oraria che non esiste.",
	"check.window_never_valid": "Questa fascia oraria viene saltata ogni giorno (la fine non è mai dopo l’inizio).",
	"common.back": "Indietro",
	"common.cancel": "Annulla",
	"common.close": "Chiudi",
	"common.loading": "Caricamento\xA0…",
	"common.minus1": "1 in meno",
	"common.minus30s": "30 secondi in meno",
	"common.minus5": "5 minuti in meno",
	"common.next": "Avanti",
	"common.plus1": "1 in più",
	"common.plus30s": "30 secondi in più",
	"common.plus5": "5 minuti in più",
	"common.undo": "Annulla",
	"create.do": "Crea gruppo",
	"create.template": "Modello",
	"date.advent_1": "1ª domenica di Avvento",
	"date.day": "Giorno",
	"date.days": "giorni",
	"date.easter_sunday": "Domenica di Pasqua",
	"date.fixed": "Data fissa",
	"date.month": "Mese",
	"device.actions": "Azioni",
	"device.chain": "Catena decisionale attuale",
	"device.clear": "Torna alla modalità automatica",
	"device.control": "Controllo: {value}",
	"device.controlled": "il gruppo è controllato",
	"device.events": "Eventi del {date}",
	"device.in_archive": "Solo nell’archivio: {group}",
	"device.missing_hint": "Questo dispositivo non esiste più in Home Assistant. Sostituiscilo con uno nuovo (nome, sottogruppo e posizione restano) o rimuovilo.",
	"device.no_events": "Nessun evento in questo giorno.",
	"device.open": "Apri i dettagli di {name}",
	"device.remove": "Rimuovi dal gruppo",
	"device.turn_off": "Spegni ora",
	"device.turn_on": "Accendi ora",
	"device.unassigned": "Questo dispositivo non è in nessun gruppo attivo.",
	"device.week": "Ultimi 7 giorni",
	"discard.leave": "Scarta",
	"discard.stay": "Continua a modificare",
	"discard.text": "Le modifiche a questo gruppo non sono ancora salvate.",
	"discard.title": "Scartare le modifiche?",
	"edge.clock": "Orario",
	"edge.not_after": "Non dopo",
	"edge.not_before": "Non prima di",
	"edge.sunrise": "Alba",
	"edge.sunset": "Tramonto",
	"edge.time": "Orario",
	"editor.add": "Aggiungi",
	"editor.add_devices": "Dispositivi",
	"editor.add_subgroup": "Sottogruppo",
	"editor.add_window": "Fascia oraria",
	"editor.advanced": "Mostra impostazioni avanzate",
	"editor.already_here": "già qui",
	"editor.as_text": "Mostra come testo",
	"editor.clear_all": "Tutti in modalità automatica",
	"editor.computed": "= {start}–{end} oggi",
	"editor.decor_name": "Nome della decorazione",
	"editor.device_missing": "non esiste più in Home Assistant",
	"editor.devices": "Dispositivi ({n})",
	"editor.devices_n": "{n, plural, one {# dispositivo} many {# dispositivi} other {# dispositivi}}",
	"editor.discard": "Scarta",
	"editor.early_at": "A un orario o in base al sole",
	"editor.early_before_end": "Minuti prima della fine del gruppo",
	"editor.early_end": "Spegni prima",
	"editor.early_none": "No",
	"editor.end": "Fine",
	"editor.end_next_day": "Finisce il giorno dopo",
	"editor.errors": "{n, plural, one {# problema} many {# problemi} other {# problemi}}: non si può ancora salvare",
	"editor.help_devices": "Le prese e le luci di questo gruppo. Nome della decorazione = nome temporaneo per questa stagione (il nome in Home Assistant resta). Un dispositivo può stare in un solo gruppo attivo: “Sposta qui” lo prende. “Sostituisci” scambia una presa guasta e mantiene nome, sottogruppo e posizione.",
	"editor.help_how": "Come commutano i dispositivi all’inizio e alla fine di una fascia: tutti insieme, uno dopo l’altro o in ordine casuale con pause. Utile con reti wireless deboli.",
	"editor.help_of": "Aiuto: {name}",
	"editor.help_presence": "La presenza è facoltativa: solo quando c’è qualcuno in casa, oppure spegni prima quando c’è qualcuno in casa. Se mancano i dati di presenza, vale solo l’orario.",
	"editor.help_preview": "Cosa farà il gruppo oggi, domani o nei prossimi 7 giorni con le impostazioni attuali (anche non salvate).",
	"editor.help_subgroups": "Parti del gruppo con regole proprie: deselezionare fasce, spegnere prima, presenza propria. Assegna i dispositivi qui sopra, in “Dispositivi”. Il piano non accende mai un sottogruppo fuori dalle fasce del gruppo.",
	"editor.help_when": "Fasce orarie in cui la decorazione è accesa: orario fisso oppure alba/tramonto ± minuti, se vuoi solo in alcuni giorni della settimana. I modelli sostituiscono tutte le fasce. La stagione limita ogni anno l’intero gruppo a un periodo di date.",
	"editor.how": "Come",
	"editor.impact": "{n, plural, one {Al salvataggio, # dispositivo viene subito riallineato al piano} many {Al salvataggio, # dispositivi vengono subito riallineati al piano} other {Al salvataggio, # dispositivi vengono subito riallineati al piano}}",
	"editor.main_part": "Gruppo principale",
	"editor.move_down": "Sposta giù",
	"editor.move_here": "Sposta qui",
	"editor.move_up": "Sposta su",
	"editor.name": "Nome",
	"editor.names_reset": "Reimposta nomi della decorazione\xA0…",
	"editor.names_reset_do": "Elimina nomi",
	"editor.names_reset_text": "{n, plural, one {Verrà eliminato # nome.} many {Verranno eliminati # nomi.} other {Verranno eliminati # nomi.}} Non viene commutato nulla.",
	"editor.no_devices": "Ancora nessun dispositivo",
	"editor.not_found": "Questo gruppo non esiste.",
	"editor.occasion": "Occasione",
	"editor.off": "Spento",
	"editor.on": "Acceso",
	"editor.presence": "Presenza",
	"editor.presence_inherit": "Come il gruppo",
	"editor.presence_none": "Nessuna",
	"editor.presence_own": "Impostazione propria",
	"editor.preview": "Anteprima del giorno",
	"editor.preview_day_none": "Niente in programma.",
	"editor.preview_none": "Niente in programma oggi",
	"editor.preview_sticky": "Oggi: accensione {on} · spegnimento {off}",
	"editor.preview_today": "Oggi",
	"editor.preview_tomorrow": "Domani",
	"editor.preview_week": "7 giorni",
	"editor.pv_off": "{what}: spegnimento",
	"editor.pv_on": "{what}: accensione",
	"editor.reload": "Ricarica",
	"editor.remote_changed": "Questo gruppo è stato modificato altrove. Le tue modifiche non sono ancora salvate.",
	"editor.remove_device": "Rimuovi {name}",
	"editor.remove_subgroup_of": "Rimuovi il sottogruppo {name}",
	"editor.remove_window": "Elimina fascia",
	"editor.save": "Salva",
	"editor.save_bar": "Salva",
	"editor.season": "Solo in un periodo dell’anno",
	"editor.season_from": "Dal (incluso)",
	"editor.season_hint": "Si ripete automaticamente ogni anno.",
	"editor.season_on": "stagione",
	"editor.season_suggest": "Usa il suggerimento per questa occasione",
	"editor.season_title": "Periodo dell’anno",
	"editor.season_to": "Al (incluso)",
	"editor.start": "Inizio",
	"editor.sub_assign": "Assegna dispositivi",
	"editor.sub_assign_hint": "Ancora nessun dispositivo. Assegna i dispositivi qui sopra, in “Dispositivi”: scegli il sottogruppo di ogni dispositivo.",
	"editor.sub_auto_hint": "Disattivato: la modalità automatica non commuta più alcun dispositivo di questo sottogruppo, nemmeno secondo gli orari del gruppo principale. Accendere e spegnere a mano resta possibile.",
	"editor.sub_auto_now": "Ha effetto subito, senza salvare.",
	"editor.sub_auto_on": "Accendi e spegni i dispositivi automaticamente",
	"editor.sub_auto_unsaved": "Disponibile dopo aver salvato il sottogruppo.",
	"editor.sub_general": "Nome e dispositivi",
	"editor.sub_no_rules": "nessuna regola propria",
	"editor.sub_rules_hint": "Disattivato: le regole proprie di questo sottogruppo (fasce, spegnimento anticipato, presenza) vengono ignorate e i suoi dispositivi seguono esattamente il gruppo principale. Le regole restano salvate.",
	"editor.sub_rules_ignored": "Regole ignorate",
	"editor.sub_rules_on": "Applica regole proprie",
	"editor.sub_without": "senza {windows}",
	"editor.subgroup": "Sottogruppo",
	"editor.subgroup_name": "Nome del sottogruppo",
	"editor.subgroup_presence": "Presenza del sottogruppo",
	"editor.subgroup_unnamed": "Sottogruppo",
	"editor.subgroup_windows": "Fasce usate da questo sottogruppo",
	"editor.subgroups": "Sottogruppi ({n})",
	"editor.subgroups_empty_short": "Nessuno: tutto commuta insieme",
	"editor.subgroups_explain": "I sottogruppi commutano con il gruppo e possono solo limitare, per esempio spegnersi prima o avere una presenza propria.",
	"editor.templates": "Modelli",
	"editor.unnamed": "Gruppo senza nome",
	"editor.unsaved": "Modifiche non salvate",
	"editor.weekdays": "Giorni della settimana",
	"editor.when": "Quando",
	"editor.when_none": "Ancora nessuna fascia oraria",
	"editor.window_name": "Nome della fascia",
	"editor.window_skipped": "Fascia saltata oggi ({reason})",
	"editor.window_unnamed": "Fascia",
	"error.device_conflict": "Un dispositivo è già in un altro gruppo attivo.",
	"error.duration_or_until": "Indica una durata oppure un orario di fine, non entrambi.",
	"error.entity_required": "Scegli un dispositivo.",
	"error.error": "Qualcosa è andato storto.",
	"error.group_archived": "Un gruppo archiviato non si può modificare. Prima ripristinalo.",
	"error.group_or_config": "Errore interno: manca il gruppo o la bozza.",
	"error.invalid_config": "Le impostazioni non sono valide.",
	"error.invalid_group": "Il gruppo non è valido.",
	"error.no_dawn": "Oggi il sole non sorge, quindi non c’è alba + 30\xA0min.",
	"error.not_loaded": "Decor Scheduler non è caricato.",
	"error.revision_required": "Errore interno: manca lo stato. Ricarica.",
	"error.same_group": "Il dispositivo è già in questo gruppo.",
	"error.stale_revision": "È stato modificato nel frattempo. Ricarica e riprova.",
	"error.unauthorized": "Solo gli amministratori possono farlo.",
	"error.unknown_group": "Questo gruppo non esiste più. Ricarica.",
	"error.unknown_history": "Questo stato salvato non esiste più.",
	"error.unknown_member": "Questo dispositivo non fa più parte del gruppo. Ricarica.",
	"error.unknown_subgroup": "Questo sottogruppo non esiste più. Ricarica.",
	"error.unknown_template": "Questo modello non esiste più.",
	"error.until_in_past": "L’orario è nel passato.",
	"exec.failed": "non riuscito",
	"exec.pending": "in attesa di conferma",
	"exec.unavailable": "non raggiungibile",
	"group.archive": "Archivia",
	"group.automation": "Modalità automatica",
	"group.automation_of": "Modalità automatica di {name}",
	"group.automation_off": "disattivata",
	"group.automation_on": "attiva",
	"group.automation_paused": "in pausa",
	"group.by_hand": "accendi o spegni a mano",
	"group.copy_name": "{name} (copia)",
	"group.count_on": "{on} di {total} accesi",
	"group.delete": "Elimina",
	"group.duplicate": "Duplica",
	"group.manual_of": "Accendi o spegni {name} a mano",
	"group.more": "Altre azioni per {name}",
	"group.next": "Prossima commutazione: {when}",
	"group.next_none": "Nessuna commutazione prevista",
	"group.now": "{state, select, on {Ora acceso} other {Ora spento}}",
	"group.open": "Apri il gruppo {name}",
	"group.save_template": "Salva come modello",
	"group.unreachable": "Non raggiungibili: {n}",
	"groups.count": "{n, plural, one {# gruppo} many {# gruppi} other {# gruppi}}",
	"groups.new": "Gruppo",
	"groups.subtitle": "{groups, plural, one {# gruppo attivo} many {# gruppi attivi} other {# gruppi attivi}} · {occasions, plural, one {# occasione} many {# occasioni} other {# occasioni}}",
	"hist.action.baseline": "stato iniziale",
	"hist.action.config_apply": "configurazione applicata",
	"hist.action.entity_renamed": "dispositivo rinominato in Home Assistant",
	"hist.action.group_archive": "gruppo archiviato",
	"hist.action.group_create": "gruppo creato",
	"hist.action.group_delete": "gruppo eliminato",
	"hist.action.group_duplicate": "gruppo duplicato",
	"hist.action.group_restore": "gruppo ripristinato",
	"hist.action.group_update": "gruppo modificato",
	"hist.action.member_add": "dispositivo aggiunto",
	"hist.action.member_move": "dispositivo spostato",
	"hist.action.member_remove": "dispositivo rimosso",
	"hist.action.member_reorder": "ordine modificato",
	"hist.action.member_replace": "dispositivo sostituito",
	"hist.action.member_set": "dispositivo modificato",
	"hist.action.names_reset": "nomi della decorazione reimpostati",
	"hist.action.other": "modifica",
	"hist.action.restore": "stato precedente ripristinato",
	"hist.action.season_end": "stagione terminata",
	"hist.action.season_start": "stagione avviata",
	"hist.action.settings": "impostazioni modificate",
	"hist.back_online": "Dispositivo di nuovo raggiungibile",
	"hist.command": "{state, select, on {Acceso} off {Spento} other {Commutato}} ({reason})",
	"hist.config": "Configurazione modificata: {action}",
	"hist.debounce": "Il dispositivo segnala {state, select, on {acceso} off {spento} other {una modifica}}: breve attesa per vedere se resta così",
	"hist.external_ignored": "Commutazione esterna ignorata, il gruppo non è controllato ({source, select, user {utente} automation {automazione} other {sul dispositivo o fuori da HA}})",
	"hist.failed": "{state, select, on {Accensione non riuscita} off {Spegnimento non riuscito} other {Commutazione non riuscita}}",
	"hist.ha_start": "Home Assistant avviato",
	"hist.ha_stop": "Home Assistant arrestato",
	"hist.history_gap_offline": "Home Assistant era spento: le commutazioni perse vengono recuperate",
	"hist.history_gap_unknown": "Home Assistant si è arrestato in modo imprevisto: durata dell’interruzione sconosciuta, le commutazioni perse vengono recuperate",
	"hist.manual_detected": "{state, select, on {Acceso} off {Spento} other {Commutato}} dall’esterno ({source, select, user {da un utente} automation {da un’automazione} other {sul dispositivo o fuori da Home Assistant}}): modalità manuale",
	"hist.member_conflict": "Dispositivo in due gruppi",
	"hist.not_reached": "Dispositivo non raggiungibile ({reason})",
	"hist.offline": "Non raggiungibile {state, select, on {all’accensione} off {allo spegnimento} other {alla commutazione}} ({reason})",
	"hist.ov.absence_began": "non c’è più nessuno in casa",
	"hist.ov.dawn": "alba + 30\xA0min",
	"hist.ov.early_off_time": "spegnimento anticipato",
	"hist.ov.max_48h": "dopo 48 ore",
	"hist.ov.switch_point": "prossimo punto di commutazione",
	"hist.override_dropped": "Modalità manuale scartata, il gruppo non è controllato",
	"hist.override_ended": "Modalità manuale terminata ({reason})",
	"hist.override_ended_plain": "Modalità manuale terminata",
	"hist.override_expired_offline": "La modalità manuale è terminata mentre il dispositivo era offline",
	"hist.pause_ended": "Pausa terminata",
	"hist.presence.absent": "nessuno in casa",
	"hist.presence.present": "qualcuno in casa",
	"hist.presence.unknown": "nessun dato",
	"hist.presence_changed": "Presenza: {from} → {to}",
	"hist.reason.added": "nuovo nel gruppo",
	"hist.reason.automation_on": "modalità automatica attivata",
	"hist.reason.back_online": "dispositivo di nuovo raggiungibile",
	"hist.reason.clear_override": "ritorno alla modalità automatica",
	"hist.reason.config_saved": "impostazioni salvate",
	"hist.reason.dawn": "alba + 30\xA0min",
	"hist.reason.direct": "comando diretto",
	"hist.reason.early_off_time": "spegnimento anticipato",
	"hist.reason.echo_correction": "correzione dopo il riscontro",
	"hist.reason.other": "altro motivo",
	"hist.reason.pause_ended": "pausa terminata",
	"hist.reason.plan": "orario",
	"hist.reason.presence": "presenza",
	"hist.reason.reconcile": "riallineamento al piano",
	"hist.reason.release": "rilascio",
	"hist.reason.restored": "gruppo ripristinato",
	"hist.reason.retry": "nuovo tentativo",
	"hist.reason.retry_dropped": "nuovo tentativo annullato",
	"hist.reason.season_end": "stagione terminata",
	"hist.reason.temporary": "comando temporaneo",
	"hist.reason.temporary_ended": "“Temporaneo” terminato",
	"hist.reason.temporary_restore": "stato prima di “Temporaneo”",
	"hist.release": "Rilasciato",
	"hist.skip.away": "nessuno in casa",
	"hist.skip.early_end": "il sottogruppo finisce prima",
	"hist.skip.early_off_present": "spento prima perché c’è qualcuno in casa",
	"hist.skip.manual": "modalità manuale",
	"hist.skip.missing": "dispositivo mancante",
	"hist.skip.not_controlled": "il gruppo al momento non è controllato",
	"hist.skip.not_today": "oggi nessuna fascia oraria",
	"hist.skip.on_schedule": "già conforme al piano",
	"hist.skip.other": "altro motivo",
	"hist.skip.retry_obsolete": "nuovo tentativo superato",
	"hist.skip.schedule": "il piano prevede altro",
	"hist.skip.send_obsolete": "superato prima dell’invio",
	"hist.skip.temporary": "“Temporaneo” ha la precedenza",
	"hist.skip.window_excluded": "la fascia oraria oggi non vale",
	"hist.skipped": "{what, select, on {Accensione saltata} off {Spegnimento saltato} other {Comando saltato}}: {reason}",
	"hist.temporary_dropped_offline": "Comando temporaneo scartato, il dispositivo era offline",
	"hist.temporary_ended": "Comando temporaneo terminato",
	"hist.unavailable": "Dispositivo non raggiungibile",
	"hist.waiting_stagger": "In attesa del proprio turno nella sequenza",
	"history.all_groups": "Tutti i gruppi",
	"history.config_only": "Solo modifiche alla configurazione",
	"history.empty": "Ancora niente registrato.",
	"history.filter": "Filtro",
	"history.group": "Gruppo",
	"history.only_deviations": "Solo scostamenti e problemi",
	"history.unknown_user": "sconosciuto",
	"legend.now": "ora {time}",
	"legend.soll": "acceso previsto",
	"light_profile.add": "Aggiungi una luce…",
	"light_profile.add_point": "Aggiungi punto",
	"light_profile.both": "Colore e luminosità",
	"light_profile.brightness": "Solo luminosità",
	"light_profile.brightness_pct": "Luminosità (%)",
	"light_profile.color_only": "Solo colore",
	"light_profile.controls": "Valori da controllare",
	"light_profile.fixed": "Valore fisso",
	"light_profile.help": "Senza profilo, le luci si accendono e si spengono senza cambiare colore o luminosità. Con un profilo si modificano solo i valori selezionati. Un punto imposta un valore fisso; più punti creano una variazione graduale, aggiornata ogni minuto.",
	"light_profile.none": "Solo on/off",
	"light_profile.point": "{percent}% della fascia",
	"light_profile.remove": "Rimuovi il profilo di illuminazione per {name}",
	"light_profile.remove_point": "Rimuovi punto: {point}",
	"light_profile.rgb": "Colore",
	"light_profile.title": "Profili di illuminazione",
	"master.pause": "Metti tutto in pausa",
	"master.pause_text": "Finché l’interruttore generale è disattivato, niente viene commutato automaticamente. I comandi diretti funzionano comunque. I gruppi mantengono le loro impostazioni.",
	"master.paused": "in pausa",
	"master.resume": "Riprendi",
	"master.resume_text": "I dispositivi dei gruppi che tornano sotto controllo vengono subito riallineati al loro piano.",
	"master.running": "attiva",
	"master.title": "Modalità automatica (tutti i gruppi)",
	"names.none": "Nessun nome da eliminare in questo ambito.",
	"names.reset_subgroup": "Reimposta i nomi di questo sottogruppo\xA0…",
	"names.scope": "Quali nomi?",
	"names.scope_group": "Tutto il gruppo",
	"names.scope_main": "Solo il gruppo principale (senza sottogruppi)",
	"names.scope_member": "Un solo dispositivo",
	"names.scope_subgroup": "Sottogruppo {name}",
	"nav.groups": "Gruppi",
	"nav.history": "Storico",
	"nav.overview": "Panoramica",
	"nav.search": "Ricerca",
	"notice.conflict": "{device} è in due gruppi attivi.",
	"notice.count": "{n, plural, one {# avviso} many {# avvisi} other {# avvisi}}",
	"notice.failed": "Commutazione di {device} non riuscita dopo diversi tentativi.",
	"notice.manual": "{device} è stato commutato sul dispositivo o fuori da Home Assistant.",
	"notice.manual_automation": "{device} è stato commutato da un’altra automazione.",
	"notice.missing": "{device} non esiste più in Home Assistant (gruppo {group}).",
	"notice.more": "{n, plural, one {# in più} many {# in più} other {# in più}}",
	"notice.none": "Niente da segnalare.",
	"notice.offline": "{device} non è raggiungibile: verrà acceso quando torna.",
	"notice.source": "Una fonte di presenza non è raggiungibile ({device}).",
	"notice.title": "Avvisi",
	"occasion.fasching": "Carnevale",
	"occasion.feier": "Festa",
	"occasion.fruehling": "Primavera",
	"occasion.ganzjaehrig": "Tutto l’anno",
	"occasion.halloween": "Halloween",
	"occasion.herbst": "Autunno",
	"occasion.ostern": "Pasqua",
	"occasion.sommer": "Estate",
	"occasion.sonstiges": "Altro",
	"occasion.weihnachten": "Natale",
	"occasion.winter": "Inverno",
	"overview.day_choice": "Scegli il giorno",
	"overview.device_note": "{device}: {note}",
	"overview.empty_text": "Crea un gruppo per le tue prese e lampade decorative, indica quando si accendono e il gruppo pensa al resto.",
	"overview.empty_title": "Ancora nessun gruppo di decorazioni",
	"overview.group_plan": "Programmazione di {name} per il giorno {day}",
	"overview.hold": "{reason, select, master_off {Modalità automatica disattivata per tutti i gruppi} paused_until {Modalità automatica in pausa fino a {until}} off_season {Fuori stagione} subgroup_paused {Modalità automatica del sottogruppo disattivata} other {Modalità automatica disattivata}}. Qui solo accensione o spegnimento, senza orario di fine.",
	"overview.master_off": "La modalità automatica è in pausa: niente viene commutato automaticamente.",
	"overview.no_devices": "Ancora nessun dispositivo in questo gruppo.",
	"overview.offline": "{device} è offline.",
	"overview.only_noteworthy": "Solo i casi da notare",
	"overview.part_manual": "Commutato a mano.",
	"overview.pick_day": "Scegli una data",
	"overview.plan_loading": "Caricamento della programmazione…",
	"overview.plan_retry": "Impossibile caricare la programmazione – riprova",
	"overview.presence_effect": "La regola di presenza influisce sulle accensioni e sugli spegnimenti di quel giorno.",
	"overview.presence_future": "La presenza può modificare accensioni e spegnimenti. Non è ancora noto quale effetto avrà quel giorno.",
	"overview.presence_no_effect": "Finora non si riscontra alcun effetto della regola di presenza in questa giornata.",
	"overview.presence_off": "{time} · {device}: comando di spegnimento in base alla regola di presenza.",
	"overview.presence_on": "{time} · {device}: comando di accensione in base alla regola di presenza.",
	"overview.presence_skipped": "{time} · {device}: azione programmata saltata a causa della regola di presenza.",
	"overview.sub_past": "{date} · retrospettiva",
	"overview.sub_plan": "{date} · solo previsione",
	"overview.sub_today": "{date} · oggi",
	"overview.temp_all": "Temporaneamente {state, select, on {acceso} other {spento}}: modalità automatica sospesa fino a {until}.",
	"overview.temp_part": "{name} temporaneamente {state, select, on {acceso} other {spento}}: modalità automatica sospesa fino a {until}.",
	"overview.temp_some": "Temporaneamente {state, select, on {acceso} other {spento}} ({n, plural, one {# dispositivo} many {# dispositivi} other {# dispositivi}}): modalità automatica sospesa per {n, plural, one {questo} many {questi} other {questi}} fino a {until}.",
	"overview.today": "Oggi",
	"overview.tomorrow": "Domani",
	"overview.yesterday": "Ieri",
	"panel.admin_only": "Solo gli amministratori possono usare Decor Scheduler.",
	"panel.error": "Impossibile caricare i dati.",
	"panel.menu": "Apri la barra laterale",
	"panel.retry": "Riprova",
	"panel.title": "Decorazioni",
	"pattern.and": "e",
	"pattern.between": "tra",
	"pattern.fixed": "Fisso",
	"pattern.interval": "Intervallo",
	"pattern.jitter": "Spostamento casuale dell’orario di inizio ±",
	"pattern.like_on": "come all’accensione",
	"pattern.off_like_on": "Spegni come all’accensione",
	"pattern.random": "Ordine casuale",
	"pattern.random_interval": "Casuale",
	"pattern.reverse": "Inverti l’ordine allo spegnimento",
	"pattern.sequential": "Uno dopo l’altro",
	"pattern.simultaneous": "Tutti insieme",
	"presence.absent_after": "Assente se non rileva nessuno per",
	"presence.add_helper": "Aiutante",
	"presence.add_motion": "Sensore di movimento / presenza",
	"presence.add_tracker": "Persona / tracker",
	"presence.bedroom_hint": "I semplici sensori di movimento non vedono chi dorme: in camera da letto usa una persona o un sensore di presenza mmWave.",
	"presence.change": "Scegli entità: {name}",
	"presence.choose": "Scegli\xA0…",
	"presence.early_off_at": "Orario di spegnimento anticipato",
	"presence.early_off_when_present": "Spegni prima se c’è qualcuno in casa",
	"presence.early_off_when_present_hint": "Dall’orario scelto: qualcuno in casa → spento; nessuno in casa → resta acceso fino alla fine normale.",
	"presence.kind_helper": "Aiutante",
	"presence.kind_motion": "Sensore di movimento / presenza",
	"presence.kind_tracker": "Persona / tracker",
	"presence.more": "{n, plural, one {# altro risultato} many {# altri risultati} other {# altri risultati}}: restringi la ricerca.",
	"presence.need_source": "Aggiungi almeno una fonte, altrimenti non si può salvare.",
	"presence.none": "Non importa",
	"presence.none_hint": "Conta solo l’orario.",
	"presence.none_summary": "Non importa",
	"presence.only_when_present": "Solo se c’è qualcuno in casa",
	"presence.only_when_present_hint": "Nessuno in casa → spento; qualcuno torna → di nuovo acceso.",
	"presence.present_when": "Indica che c’è qualcuno in casa quando",
	"presence.remove_source_of": "Rimuovi la fonte {name}",
	"presence.rule": "Regola",
	"presence.search": "Cerca per nome o entità",
	"presence.sources": "Fonti (ne basta una)",
	"presence.tracker_note": "Conta come assente se fuori casa da almeno 10\xA0min.",
	"presence.when_off": "è disattivato",
	"presence.when_on": "è attivato",
	"reason.away": "Spento: nessuno in casa (fascia fino a {until})",
	"reason.early_end": "Spento: il sottogruppo finisce prima (fascia fino a {until})",
	"reason.early_off_present": "Spento: qualcuno in casa dopo l’orario di spegnimento anticipato (fascia fino a {until})",
	"reason.manual": "{state, select, on {Acceso} off {Spento} other {–}}: {source, select, user {commutato a mano (in Home Assistant)} automation {commutato da un’automazione (conta come manuale)} other {commutato sul dispositivo o fuori da Home Assistant}} da {since}, valido fino a {until}",
	"reason.missing": "Mancante: {entity} non esiste più in Home Assistant",
	"reason.not_controlled.master_off": "Non controllato: interruttore generale disattivato (modalità automatica in pausa per tutti i gruppi)",
	"reason.not_controlled.off_season": "Non controllato: fuori stagione (prossimo inizio {until})",
	"reason.not_controlled.paused": "Non controllato: la modalità automatica del gruppo è in pausa",
	"reason.not_controlled.paused_until": "Non controllato: in pausa fino a {until}",
	"reason.not_controlled.subgroup_paused": "Non controllato: la modalità automatica del sottogruppo è in pausa",
	"reason.not_today": "Spento: oggi nessuna fascia oraria",
	"reason.on_schedule": "Acceso: fascia oraria fino a {until}",
	"reason.presence_unclear": "presenza incerta: vale l’orario",
	"reason.schedule": "Spento: fuori dalle fasce orarie",
	"reason.temporary": "{state, select, on {Acceso} off {Spento} other {–}}: temporaneamente fino a {until}",
	"reason.unknown": "Motivo sconosciuto ({code})",
	"reason.window_excluded": "Spento: questa fascia oraria non è usata dal sottogruppo",
	"release.archive_mode": "Modalità di archiviazione",
	"release.do_archive": "Archivia",
	"release.do_delete": "Elimina",
	"release.do_remove-member": "Rimuovi",
	"release.res_already_off": "già spento",
	"release.res_not_reached": "dispositivo non raggiungibile",
	"release.res_sent": "spegnimento confermato",
	"release.result": "Risultato per dispositivo",
	"release.text_archive": "Il gruppo {name} smette di commutare e libera i suoi dispositivi.",
	"release.text_delete": "Il gruppo {name} viene eliminato definitivamente.",
	"release.text_remove-member": "{name} viene liberato da questo gruppo.",
	"release.title_archive": "Archivia {name}",
	"release.title_delete": "Elimina {name}",
	"release.title_remove-member": "Rimuovi {name}",
	"release.turn_off": "Spegni ora i dispositivi",
	"release.turn_off_hint": "Un unico comando ai dispositivi raggiungibili; dopo non si riprova nulla.",
	"release.with_devices": "Con i dispositivi",
	"release.with_devices_hint": "Elenco dei dispositivi e nomi della decorazione restano salvati.",
	"release.without_devices": "Senza dispositivi",
	"release.without_devices_hint": "Restano solo le impostazioni.",
	"replace.btn": "Sostituisci\xA0…",
	"replace.btn_of": "Sostituisci {name}",
	"replace.busy": "Già in un gruppo attivo: prima rimuovilo dall’altro gruppo.",
	"replace.do": "Sostituisci con questo",
	"replace.hint": "Il nuovo dispositivo riprende nome della decorazione, sottogruppo e posizione. Non deve essere in un altro gruppo attivo.",
	"replace.self": "Dispositivo attuale",
	"replace.title": "Sostituisci {name}",
	"search.active": "Gruppo attivo",
	"search.also_archive": "Anche nell’archivio: {group}",
	"search.archive": "Solo nell’archivio",
	"search.assign_text": "In quale gruppo deve andare {device}?",
	"search.blocked_by_groups": "Bloccato: un membro di questo gruppo HA è in un altro gruppo.",
	"search.free": "Non assegnato",
	"search.hint": "Nomi della decorazione, nomi di Home Assistant, aree, anche precedenti.",
	"search.none": "Nessun risultato.",
	"search.only_archive": "Solo nell’archivio: {group}",
	"search.placeholder": "Cerca dispositivi",
	"search.short": "Cerca dispositivo",
	"search.title": "Trova un dispositivo",
	"search.to_group": "Al gruppo\xA0…",
	"season.devices_on": "{n, plural, one {# dispositivo acceso} many {# dispositivi accesi} other {# dispositivi accesi}}",
	"season.end": "Termina stagione",
	"season.end_effect": "Mette in pausa la modalità automatica ed elimina i nomi della decorazione dei gruppi scelti.",
	"season.end_title": "Termina stagione: {occasion}",
	"season.has_own_season": "Ha una propria stagione e comunque si ferma da solo dal {date}; terminarla disattiva la modalità automatica, quindi l’anno prossimo non ripartirà da solo.",
	"season.none": "Nessun gruppo corrispondente.",
	"season.paused_hold": "I gruppi in pausa tengono riservati i loro dispositivi. Per liberarli, archivia il gruppo.",
	"season.start": "Avvia stagione",
	"season.start_effect": "Riattiva la modalità automatica per riallineare i dispositivi al piano. Poi inserisci i nomi della decorazione.",
	"season.start_title": "Avvia stagione: {occasion}",
	"settings.changes": "{n, plural, one {# modifica} many {# modifiche} other {# modifiche}}",
	"settings.dawn": "Regola dell’alba + 30\xA0min",
	"settings.dawn_hint": "I dispositivi accesi a mano fuori da tutte le fasce si spengono all’alba + 30\xA0min.",
	"settings.docs": "Documentazione",
	"settings.echo": "Finestra di eco",
	"settings.echo_hint": "Per questo tempo dopo un proprio comando, una risposta corrispondente del dispositivo vale come conferma e non come commutazione a mano. Aumentalo se i dispositivi sono lenti.",
	"settings.group_removed": "gruppo eliminato",
	"settings.history_days": "Storico (giorni)",
	"settings.history_days_hint": "Per quanto tempo commutazioni e modifiche restano nello storico. Le voci più vecchie vengono eliminate.",
	"settings.no_changes": "nessuna modifica",
	"settings.restore": "Ripristina questo stato",
	"settings.restore_affects": "Commutazione immediata: {devices}",
	"settings.restore_affects_none": "Nessun dispositivo commuta subito.",
	"settings.restore_errors": "Impossibile ripristinare questo stato:",
	"settings.restore_removes": "Gruppi che verranno eliminati:",
	"settings.restore_runtime": "Pause, modalità manuale e comandi temporanei non vengono mai ripristinati.",
	"settings.restore_skipped": "Saltati (archiviati – ripristina dall’archivio):",
	"settings.restore_stale": "La configurazione è cambiata nel frattempo – anteprima aggiornata.",
	"settings.restore_text": "Ripristina lo stato del {time}: {summary}",
	"settings.settle": "Tempo di assestamento dopo l’avvio",
	"settings.settle_hint": "Tempo di attesa dopo un riavvio di Home Assistant, perché tutti i dispositivi possano segnalare il proprio stato. Poi la modalità automatica si riallinea al piano.",
	"settings.state_off": "disattivato",
	"settings.state_on": "attivato",
	"settings.title": "Impostazioni",
	"settings.tour": "Introduzione e tour guidato",
	"settings.undo": "Annulla modifiche",
	"settings.undo_empty": "Nessuno stato precedente.",
	"status.away": "Spento: nessuno in casa",
	"status.early_off": "Spento prima: qualcuno in casa",
	"status.manual_off": "Manuale (spento)",
	"status.manual_on": "Manuale (acceso)",
	"status.no_devices": "Nessun dispositivo",
	"status.not_today": "Oggi nessuna fascia",
	"status.off_schedule": "Spento",
	"status.off_season": "Fuori stagione",
	"status.on_schedule": "Acceso",
	"status.partly_manual": "In parte manuale",
	"status.paused": "In pausa",
	"status.problem": "Problema",
	"status.switching": "Commutazione in corso",
	"status.temporary": "Temporaneo",
	"template.all_night": "Tutta la notte",
	"template.apply": "Applica modello",
	"template.ask_text": "{n, plural, one {Le fasce verranno sostituite. Questa impostazione di un sottogruppo non vale più:} many {Le fasce verranno sostituite. Queste # impostazioni dei sottogruppi non valgono più:} other {Le fasce verranno sostituite. Queste # impostazioni dei sottogruppi non valgono più:}}",
	"template.ask_title": "Applicare il modello {name}?",
	"template.ask_undo": "Puoi annullarlo finché non salvi.",
	"template.custom": "Personalizzato",
	"template.early_before": "{n}\xA0min prima della fine del gruppo",
	"template.evening": "Sera",
	"template.loss_early": "{subgroup}: si spegne prima nella fascia {window} ({what})",
	"template.loss_excluded": "{subgroup}: fascia {window} deselezionata",
	"template.morning_evening": "Mattina e sera",
	"timed.custom": "Altro\xA0…",
	"timed.date": "Data",
	"timed.do_temporary": "Imposta",
	"timed.ends_at": "Termina il {when}",
	"timed.for": "Per",
	"timed.off": "Spento",
	"timed.on": "Acceso",
	"timed.problem_duration_invalid": "Scegli una durata.",
	"timed.problem_too_far": "È troppo lontano nel futuro.",
	"timed.problem_until_in_past": "Questo momento è nel passato.",
	"timed.problem_until_missing": "Scegli una data e un orario.",
	"timed.state": "Commuta",
	"timed.temporary_btn": "Accendi/spegni temporaneamente\xA0…",
	"timed.temporary_note": "Poi vale di nuovo il piano (o lo stato precedente se il gruppo non è controllato). Se qualcuno accende o spegne un dispositivo a mano, il comando temporaneo termina solo per quel dispositivo.",
	"timed.temporary_title": "Temporaneamente: {name}",
	"timed.time": "Orario",
	"timed.until": "Oppure fino a un momento preciso",
	"timed.until_pick": "Fino a data e ora",
	"toast.added": "Dispositivo aggiunto",
	"toast.archived": "Gruppo archiviato",
	"toast.cleared": "Tornato alla modalità automatica",
	"toast.created": "Gruppo creato",
	"toast.deleted": "Gruppo eliminato",
	"toast.device_added_draft": "Aggiunto: salva per applicare",
	"toast.duplicated": "Gruppo duplicato",
	"toast.master_off": "Modalità automatica in pausa",
	"toast.master_on": "Modalità automatica ripresa",
	"toast.moved": "Dispositivo spostato",
	"toast.names_reset": "Nomi della decorazione eliminati",
	"toast.removed": "Dispositivo rimosso",
	"toast.replaced": "Dispositivo sostituito",
	"toast.restored": "Gruppo ripristinato",
	"toast.restored_config": "Stato ripristinato",
	"toast.saved": "Salvato",
	"toast.season_ended": "Stagione terminata",
	"toast.season_started": "Stagione avviata",
	"toast.switched_off": "Spento",
	"toast.switched_on": "Acceso",
	"toast.template_applied": "Modello applicato: le fasce sono state sostituite.",
	"toast.template_saved": "Modello salvato",
	"toast.temporary": "Comando temporaneo impostato",
	"tour.choose": "Facciamo un giro?",
	"tour.demo_banner": "Modalità demo: niente viene salvato né commutato",
	"tour.demo_note": "Modalità demo: non è stato modificato niente.",
	"tour.done": "Fatto",
	"tour.end": "Esci",
	"tour.idea1": "Le decorazioni vanno e vengono, le tue impostazioni restano.",
	"tour.idea1_title": "Le decorazioni vanno e vengono",
	"tour.idea2": "Decidi tu quando accendere ogni decorazione: il gruppo fa il resto, anche dopo un riavvio o un guasto della rete wireless.",
	"tour.idea2_title": "Tu dici quando",
	"tour.idea3": "Se qualcosa non si accende, accanto c’è scritto perché.",
	"tour.idea3_title": "Sempre un motivo",
	"tour.later": "Più tardi",
	"tour.long": "Tour dettagliato (14 passaggi)",
	"tour.s_archive": "I gruppi archiviati non comandano mai nulla e liberano i loro dispositivi per altri gruppi.",
	"tour.s_archive_title": "L’archivio",
	"tour.s_automation": "Disattivala per mettere in pausa il gruppo. I comandi diretti funzionano comunque.",
	"tour.s_automation_title": "Modalità automatica di un gruppo",
	"tour.s_dashboard": "Per le altre persone in casa basta una normale plancia con gli interruttori dei gruppi e lo stato, senza diritti di amministratore.",
	"tour.s_dashboard_title": "Plance",
	"tour.s_editor": "Nella sezione “Quando”, imposta un colore e una luminosità fissi oppure una variazione graduale per ciascuna luce in un intervallo di tempo.",
	"tour.s_editor_title": "L’editor dei gruppi",
	"tour.s_groups": "Qui attivi o disattivi la modalità automatica di ogni gruppo. Tocca il nome per modificare il gruppo.",
	"tour.s_groups_title": "Gruppi",
	"tour.s_help": "Con questo pulsante riapri l’introduzione in qualsiasi momento.",
	"tour.s_help_title": "Aiuto",
	"tour.s_history": "Tutto ciò che i gruppi hanno deciso, comprese le commutazioni saltate.",
	"tour.s_history_title": "Storico",
	"tour.s_manual": "Se qualcuno accende o spegne un dispositivo a mano, il suo stato viene mantenuto fino alla prossima commutazione prevista per quel dispositivo.",
	"tour.s_manual_title": "Modalità manuale",
	"tour.s_names": "Dai a ogni presa un nome temporaneo come “Stelle alla finestra”. Nell’editor si reimpostano per gruppo.",
	"tour.s_names_title": "Nomi della decorazione",
	"tour.s_overview": "Visualizza una programmazione per ogni gruppo e le notifiche più importanti.",
	"tour.s_overview_title": "La panoramica",
	"tour.s_search": "Trova un dispositivo e guarda a quale gruppo appartiene.",
	"tour.s_search_title": "Ricerca",
	"tour.s_season": "Finito il Natale, termina la stagione: le modalità automatiche vanno in pausa e i nomi della decorazione vengono eliminati. L’anno prossimo, riavviala.",
	"tour.s_season_title": "Terminare e avviare una stagione",
	"tour.s_statusline": "Le notifiche ti informano, ad esempio, su quali dispositivi non sono raggiungibili.",
	"tour.s_statusline_title": "La riga di stato",
	"tour.s_temporary": "Questo interruttore accende o spegne il gruppo per un po’ o fino a un orario preciso. Poi torna a valere il piano. Se la modalità automatica è disattivata, accende e spegne soltanto.",
	"tour.s_temporary_title": "Accendere o spegnere temporaneamente",
	"tour.s_timebar": "La barra mostra quando è prevista l’accensione del gruppo.",
	"tour.s_timebar_title": "La barra delle 24 ore",
	"tour.short": "Tour breve (5 passaggi)",
	"tour.step": "Passaggio {n} di {total}",
	"tour.title": "Introduzione",
	"winskip.other": "altro motivo",
	"winskip.out_of_season": "fuori stagione",
	"winskip.sun_event_missing": "quel giorno manca l’evento solare necessario",
	"winskip.weekday": "non in questo giorno della settimana",
	"winskip.window_empty": "la fine non è dopo l’inizio",
	"winskip.window_invalid": "i limiti si contraddicono",
	"winskip.window_too_long": "la fascia durerebbe più di 24 ore"
}, Ci = /* @__PURE__ */ t({ default: () => wi }), wi = {
	"archive.auto_on": "Automatische modus meteen aanzetten",
	"archive.blocked_note": "{n, plural, one {Los eerst # conflict op.} other {Los eerst # conflicten op.}}",
	"archive.conflict_in": "{device} zit in {group}",
	"archive.conflict_via": "(via {device})",
	"archive.conflicts_title": "{n, plural, one {Geblokkeerd: # apparaat zit al in een actieve groep} other {Geblokkeerd: # apparaten zitten al in actieve groepen}}",
	"archive.devices": "{n, plural, one {# apparaat} other {# apparaten}}",
	"archive.empty": "Het archief is leeg.",
	"archive.keep": "Behouden",
	"archive.missing_title": "{n, plural, one {# apparaat bestaat niet meer in Home Assistant} other {# apparaten bestaan niet meer in Home Assistant}}",
	"archive.move_here": "Hierheen verplaatsen",
	"archive.move_marked": "Wordt bij het herstellen hierheen verplaatst (daar verwijderd zonder uitschakelen).",
	"archive.preview_none": "Er schakelt niets meteen.",
	"archive.preview_off": "Er schakelt niets – de automatische modus blijft uit tot je die inschakelt.",
	"archive.preview_title": "Schakelt meteen:",
	"archive.remove": "Verwijderen",
	"archive.remove_there": "Daar verwijderen",
	"archive.restore": "Herstellen",
	"archive.restore_note": "Oude pauzes, handbediening en tijdelijke commando's komen nooit terug.",
	"archive.restore_title": "{name} herstellen",
	"archive.since": "sinds {date}",
	"archive.title": "Archief ({n})",
	"archive.will_keep": "Blijft in de groep en wordt als ontbrekend getoond.",
	"archive.will_remove": "Wordt na het herstellen verwijderd.",
	"archive.will_replace": "Wordt na het herstellen vervangen door {name}.",
	"chain.controlled": "Groep wordt aangestuurd (schakelaar, automatische modus, pauze, seizoen)",
	"chain.early_end": "Vroeg einde van de subgroep niet bereikt",
	"chain.exists": "Apparaat bestaat in HA",
	"chain.manual": "Geen handbediening",
	"chain.on": "Anders aan",
	"chain.presence": "Aanwezigheid staat het toe",
	"chain.temporary": "Geen tijdelijk commando",
	"chain.window": "Binnen een tijdvenster",
	"check.duplicate_id": "Een ID komt vaker dan één keer voor.",
	"check.early_end_later_than_group": "Een subgroep mag niet later eindigen dan de groep.",
	"check.early_off_never_effective": "“Eerder uit” valt nooit binnen een tijdvenster en werkt dus nooit.",
	"check.early_off_without_time": "“Eerder uit als er iemand thuis is” heeft een tijd nodig.",
	"check.end_before_start": "Het seizoen eindigt vóór het begint.",
	"check.group_archived": "De groep is gearchiveerd.",
	"check.invalid": "Ongeldige instelling.",
	"check.invalid_anchor": "De referentiedatum van het seizoen is ongeldig.",
	"check.invalid_day": "Deze maand heeft die dag niet (seizoen).",
	"check.invalid_entity": "Alleen schakelaars en lampen kunnen deco-apparaten zijn.",
	"check.invalid_id": "Ongeldige groeps-ID.",
	"check.invalid_interval": "Het interval tussen schakelstappen is ongeldig (geldt voor aan en uit).",
	"check.invalid_month": "De maand van het seizoen is ongeldig.",
	"check.invalid_time": "Voer tijden in zonder tijdzone.",
	"check.invalid_weekdays": "Kies minstens één weekdag.",
	"check.light_profile_needs_light": "Lichtprofielen zijn alleen beschikbaar voor lampen.",
	"check.light_profile_unknown_member": "Het lichtprofiel verwijst naar een onbekend apparaat.",
	"check.longer_than_a_year": "Het seizoen duurt langer dan een jaar.",
	"check.member_conflict": "Een apparaat zit al in een andere actieve groep.",
	"check.negative_jitter": "De willekeurige afwijking mag niet negatief zijn.",
	"check.not_before_after_not_after": "“Niet vóór” ligt na “niet na”.",
	"check.offset_too_large": "De dagverschuiving van het seizoen is te groot.",
	"check.other": "Ongeldige instelling.",
	"check.out_of_range": "Een getal ligt buiten het toegestane bereik.",
	"check.own_entity": "Schakelaars van Decor Scheduler zelf kunnen geen deco-apparaten zijn.",
	"check.presence_without_source": "De aanwezigheidsregel heeft een bron nodig.",
	"check.schema": "Ongeldige invoer.",
	"check.stale_revision": "De configuratie is intussen gewijzigd. Herlaad de pagina.",
	"check.unknown_subgroup": "Een apparaat verwijst naar een subgroep die niet bestaat.",
	"check.unknown_window": "Een subgroep verwijst naar een tijdvenster dat niet bestaat.",
	"check.window_never_valid": "Dit tijdvenster vervalt elke dag (het einde ligt nooit na het begin).",
	"common.back": "Terug",
	"common.cancel": "Annuleren",
	"common.close": "Sluiten",
	"common.loading": "Laden\xA0…",
	"common.minus1": "1 minder",
	"common.minus30s": "30 seconden minder",
	"common.minus5": "5 minuten minder",
	"common.next": "Volgende",
	"common.plus1": "1 meer",
	"common.plus30s": "30 seconden meer",
	"common.plus5": "5 minuten meer",
	"common.undo": "Ongedaan maken",
	"create.do": "Groep aanmaken",
	"create.template": "Sjabloon",
	"date.advent_1": "1e advent",
	"date.day": "Dag",
	"date.days": "dagen",
	"date.easter_sunday": "Paaszondag",
	"date.fixed": "Vaste datum",
	"date.month": "Maand",
	"device.actions": "Acties",
	"device.chain": "Beslisketen nu",
	"device.clear": "Terug naar automatische modus",
	"device.control": "Aansturing: {value}",
	"device.controlled": "de groep wordt aangestuurd",
	"device.events": "Gebeurtenissen op {date}",
	"device.in_archive": "Alleen in het archief: {group}",
	"device.missing_hint": "Dit apparaat bestaat niet meer in Home Assistant. Vervang het door een nieuw (naam, subgroep en positie blijven) of verwijder het.",
	"device.no_events": "Geen gebeurtenissen op deze dag.",
	"device.open": "Details van {name} openen",
	"device.remove": "Uit groep verwijderen",
	"device.turn_off": "Nu uitschakelen",
	"device.turn_on": "Nu inschakelen",
	"device.unassigned": "Dit apparaat zit niet in een actieve groep.",
	"device.week": "Laatste 7 dagen",
	"discard.leave": "Verwerpen",
	"discard.stay": "Verder bewerken",
	"discard.text": "Je wijzigingen in deze groep zijn nog niet opgeslagen.",
	"discard.title": "Wijzigingen verwerpen?",
	"edge.clock": "Tijd",
	"edge.not_after": "Niet na",
	"edge.not_before": "Niet vóór",
	"edge.sunrise": "Zonsopkomst",
	"edge.sunset": "Zonsondergang",
	"edge.time": "Kloktijd",
	"editor.add": "Toevoegen",
	"editor.add_devices": "Apparaten",
	"editor.add_subgroup": "Subgroep",
	"editor.add_window": "Tijdvenster",
	"editor.advanced": "Geavanceerde instellingen tonen",
	"editor.already_here": "al hier",
	"editor.as_text": "Als tekst tonen",
	"editor.clear_all": "Alles terug naar automatische modus",
	"editor.computed": "= {start}–{end} vandaag",
	"editor.decor_name": "Deconaam",
	"editor.device_missing": "bestaat niet in Home Assistant",
	"editor.devices": "Apparaten ({n})",
	"editor.devices_n": "{n, plural, one {# apparaat} other {# apparaten}}",
	"editor.discard": "Verwerpen",
	"editor.early_at": "Op een tijd of zontijd",
	"editor.early_before_end": "Minuten vóór het einde van de groep",
	"editor.early_end": "Eindigt eerder",
	"editor.early_none": "Nee",
	"editor.end": "Einde",
	"editor.end_next_day": "Eindigt de volgende dag",
	"editor.errors": "{n, plural, one {# probleem} other {# problemen}} – opslaan kan nog niet",
	"editor.help_devices": "De stekkers en lampen van deze groep. Deconaam = tijdelijke naam voor dit seizoen (de naam in Home Assistant blijft). Een apparaat kan maar in één actieve groep zitten – “hierheen verplaatsen” neemt het over. “Vervangen” ruilt een kapotte stekker en behoudt naam, subgroep en positie.",
	"editor.help_how": "Hoe de apparaten aan het begin en einde van een venster schakelen: allemaal tegelijk, na elkaar of in willekeurige volgorde met pauzes. Handig bij een zwak draadloos netwerk.",
	"editor.help_of": "Hulp: {name}",
	"editor.help_presence": "Aanwezigheid is optioneel: alleen als er iemand thuis is, of eerder uit als er iemand thuis is. Zonder aanwezigheidsgegevens geldt gewoon het schema.",
	"editor.help_preview": "Wat de groep vandaag, morgen of de komende 7 dagen doet met de huidige (ook niet-opgeslagen) instellingen.",
	"editor.help_subgroups": "Delen van de groep met eigen regels: vensters uitsluiten, eerder uit, eigen aanwezigheid. Wijs de apparaten hierboven toe onder “Apparaten”. Het plan schakelt een subgroep nooit in buiten de vensters van de groep.",
	"editor.help_when": "Tijdvensters waarin de deco brandt: vaste tijd of zonsopkomst/-ondergang ± minuten, eventueel alleen op bepaalde weekdagen. Sjablonen vervangen alle vensters. Het seizoen beperkt de hele groep elk jaar tot een datumbereik.",
	"editor.how": "Hoe",
	"editor.impact": "{n, plural, one {Bij opslaan wordt # apparaat meteen op het plan afgestemd} other {Bij opslaan worden # apparaten meteen op het plan afgestemd}}",
	"editor.main_part": "Hoofdgroep",
	"editor.move_down": "Omlaag",
	"editor.move_here": "Hierheen verplaatsen",
	"editor.move_up": "Omhoog",
	"editor.name": "Naam",
	"editor.names_reset": "Deconamen resetten\xA0…",
	"editor.names_reset_do": "Namen wissen",
	"editor.names_reset_text": "{n, plural, one {# naam wordt} other {# namen worden}} gewist. Er wordt niets geschakeld.",
	"editor.no_devices": "Nog geen apparaten",
	"editor.not_found": "Deze groep bestaat niet.",
	"editor.occasion": "Gelegenheid",
	"editor.off": "Uit",
	"editor.on": "Aan",
	"editor.presence": "Aanwezigheid",
	"editor.presence_inherit": "Zoals de groep",
	"editor.presence_none": "Geen",
	"editor.presence_own": "Eigen instelling",
	"editor.preview": "Dagvoorbeeld",
	"editor.preview_day_none": "Niets gepland.",
	"editor.preview_none": "Vandaag niets gepland",
	"editor.preview_sticky": "Vandaag: aan {on} · uit {off}",
	"editor.preview_today": "Vandaag",
	"editor.preview_tomorrow": "Morgen",
	"editor.preview_week": "7 dagen",
	"editor.pv_off": "{what} uit",
	"editor.pv_on": "{what} aan",
	"editor.reload": "Herladen",
	"editor.remote_changed": "Deze groep is elders gewijzigd. Je wijzigingen zijn nog niet opgeslagen.",
	"editor.remove_device": "{name} verwijderen",
	"editor.remove_subgroup_of": "Subgroep {name} verwijderen",
	"editor.remove_window": "Venster verwijderen",
	"editor.save": "Opslaan",
	"editor.save_bar": "Opslaan",
	"editor.season": "Alleen in een periode van het jaar",
	"editor.season_from": "Van (inclusief)",
	"editor.season_hint": "Herhaalt zich elk jaar vanzelf.",
	"editor.season_on": "seizoen",
	"editor.season_suggest": "Voorstel voor deze gelegenheid gebruiken",
	"editor.season_title": "Periode in het jaar",
	"editor.season_to": "Tot (inclusief)",
	"editor.start": "Begin",
	"editor.sub_assign": "Apparaten toewijzen",
	"editor.sub_assign_hint": "Nog geen apparaten. Wijs ze hierboven toe onder “Apparaten”: kies bij het apparaat de subgroep.",
	"editor.sub_auto_hint": "Uit: de automatische modus schakelt geen enkel apparaat van deze subgroep meer, ook niet op de tijden van de hoofdgroep. Met de hand schakelen blijft mogelijk.",
	"editor.sub_auto_now": "Werkt meteen, zonder opslaan.",
	"editor.sub_auto_on": "Apparaten automatisch in- en uitschakelen",
	"editor.sub_auto_unsaved": "Beschikbaar zodra de subgroep is opgeslagen.",
	"editor.sub_general": "Naam en apparaten",
	"editor.sub_no_rules": "geen eigen regels",
	"editor.sub_rules_hint": "Uit: de eigen regels van deze subgroep (vensters, eerder uit, aanwezigheid) worden genegeerd; de apparaten schakelen precies zoals de hoofdgroep. De regels blijven bewaard.",
	"editor.sub_rules_ignored": "Regels genegeerd",
	"editor.sub_rules_on": "Eigen regels toepassen",
	"editor.sub_without": "zonder {windows}",
	"editor.subgroup": "Subgroep",
	"editor.subgroup_name": "Naam van de subgroep",
	"editor.subgroup_presence": "Aanwezigheid van de subgroep",
	"editor.subgroup_unnamed": "Subgroep",
	"editor.subgroup_windows": "Vensters die deze subgroep gebruikt",
	"editor.subgroups": "Subgroepen ({n})",
	"editor.subgroups_empty_short": "Geen – alles schakelt samen",
	"editor.subgroups_explain": "Subgroepen schakelen mee met de groep en kunnen alleen beperken – bijvoorbeeld eerder uit of een eigen aanwezigheid.",
	"editor.templates": "Sjablonen",
	"editor.unnamed": "Groep zonder naam",
	"editor.unsaved": "Niet-opgeslagen wijzigingen",
	"editor.weekdays": "Weekdagen",
	"editor.when": "Wanneer",
	"editor.when_none": "Nog geen tijdvenster",
	"editor.window_name": "Naam van het venster",
	"editor.window_skipped": "Venster vervalt vandaag ({reason})",
	"editor.window_unnamed": "Venster",
	"error.device_conflict": "Een apparaat zit al in een andere actieve groep.",
	"error.duration_or_until": "Geef precies één op: duur of tijdstip.",
	"error.entity_required": "Kies een apparaat.",
	"error.error": "Er ging iets mis.",
	"error.group_archived": "Een gearchiveerde groep kan niet worden bewerkt. Herstel die eerst.",
	"error.group_or_config": "Interne fout: groep of concept ontbreekt.",
	"error.invalid_config": "De instellingen zijn ongeldig.",
	"error.invalid_group": "De groep is ongeldig.",
	"error.no_dawn": "Er is vandaag geen dageraad (zonsopkomst + 30 min): geen zonsopkomst.",
	"error.not_loaded": "Decor Scheduler is niet geladen.",
	"error.revision_required": "Interne fout: stand ontbreekt. Herlaad de pagina.",
	"error.same_group": "Het apparaat zit al in deze groep.",
	"error.stale_revision": "Dit is intussen gewijzigd. Herlaad en probeer het opnieuw.",
	"error.unauthorized": "Alleen beheerders mogen dit.",
	"error.unknown_group": "Deze groep bestaat niet meer. Herlaad de pagina.",
	"error.unknown_history": "Deze opgeslagen stand bestaat niet meer.",
	"error.unknown_member": "Dit apparaat hoort niet meer bij de groep. Herlaad de pagina.",
	"error.unknown_subgroup": "Deze subgroep bestaat niet meer. Herlaad de pagina.",
	"error.unknown_template": "Dit sjabloon bestaat niet meer.",
	"error.until_in_past": "Het tijdstip ligt in het verleden.",
	"exec.failed": "mislukt",
	"exec.pending": "wacht op bevestiging",
	"exec.unavailable": "niet bereikbaar",
	"group.archive": "Archiveren",
	"group.automation": "Automatisch",
	"group.automation_of": "Automatische modus: {name}",
	"group.automation_off": "uit",
	"group.automation_on": "aan",
	"group.automation_paused": "gepauzeerd",
	"group.by_hand": "met de hand schakelen",
	"group.copy_name": "{name} (kopie)",
	"group.count_on": "{on} van {total} aan",
	"group.delete": "Verwijderen",
	"group.duplicate": "Dupliceren",
	"group.manual_of": "{name} met de hand in- of uitschakelen",
	"group.more": "Meer acties voor {name}",
	"group.next": "Volgende schakeling: {when}",
	"group.next_none": "Geen schakeling gepland",
	"group.now": "{state, select, on {Nu aan} other {Nu uit}}",
	"group.open": "Groep {name} openen",
	"group.save_template": "Opslaan als sjabloon",
	"group.unreachable": "{n} niet bereikbaar",
	"groups.count": "{n, plural, one {# groep} other {# groepen}}",
	"groups.new": "Groep",
	"groups.subtitle": "{groups, plural, one {# actieve groep} other {# actieve groepen}} · {occasions, plural, one {# gelegenheid} other {# gelegenheden}}",
	"hist.action.baseline": "beginstand",
	"hist.action.config_apply": "configuratie toegepast",
	"hist.action.entity_renamed": "apparaat hernoemd in Home Assistant",
	"hist.action.group_archive": "groep gearchiveerd",
	"hist.action.group_create": "groep aangemaakt",
	"hist.action.group_delete": "groep verwijderd",
	"hist.action.group_duplicate": "groep gedupliceerd",
	"hist.action.group_restore": "groep hersteld",
	"hist.action.group_update": "groep bewerkt",
	"hist.action.member_add": "apparaat toegevoegd",
	"hist.action.member_move": "apparaat verplaatst",
	"hist.action.member_remove": "apparaat verwijderd",
	"hist.action.member_reorder": "volgorde gewijzigd",
	"hist.action.member_replace": "apparaat vervangen",
	"hist.action.member_set": "apparaat bewerkt",
	"hist.action.names_reset": "deconamen gereset",
	"hist.action.other": "wijziging",
	"hist.action.restore": "eerdere stand hersteld",
	"hist.action.season_end": "seizoen beëindigd",
	"hist.action.season_start": "seizoen gestart",
	"hist.action.settings": "instellingen gewijzigd",
	"hist.back_online": "Apparaat weer bereikbaar",
	"hist.command": "Geschakeld: {state, select, on {aan} off {uit} other {?}} ({reason})",
	"hist.config": "Configuratie gewijzigd: {action}",
	"hist.debounce": "Apparaat meldt {state, select, on {aan} off {uit} other {een wijziging}} – even afwachten of het zo blijft",
	"hist.external_ignored": "Schakeling van buitenaf genegeerd, groep wordt niet aangestuurd ({source, select, user {gebruiker} automation {automatisering} other {op het apparaat of buiten HA}})",
	"hist.failed": "{state, select, on {Inschakelen} off {Uitschakelen} other {Schakelen}} mislukt",
	"hist.ha_start": "Home Assistant gestart",
	"hist.ha_stop": "Home Assistant gestopt",
	"hist.history_gap_offline": "Home Assistant was uit – gemiste schakelingen worden ingehaald",
	"hist.history_gap_unknown": "Home Assistant is onverwacht gestopt – uitvalduur onbekend, gemiste schakelingen worden ingehaald",
	"hist.manual_detected": "Van buitenaf {state, select, on {ingeschakeld} off {uitgeschakeld} other {geschakeld}} ({source, select, user {door een gebruiker} automation {door een automatisering} other {op het apparaat of buiten Home Assistant}}) – handbediening",
	"hist.member_conflict": "Apparaat in twee groepen",
	"hist.not_reached": "Apparaat niet bereikbaar ({reason})",
	"hist.offline": "Niet bereikbaar bij {state, select, on {inschakelen} off {uitschakelen} other {schakelen}} ({reason})",
	"hist.ov.absence_began": "niemand meer thuis",
	"hist.ov.dawn": "dageraad (+ 30 min)",
	"hist.ov.early_off_time": "eerder uit",
	"hist.ov.max_48h": "na 48 uur",
	"hist.ov.switch_point": "volgend schakelmoment",
	"hist.override_dropped": "Handbediening vervallen, groep wordt niet aangestuurd",
	"hist.override_ended": "Handbediening beëindigd ({reason})",
	"hist.override_ended_plain": "Handbediening beëindigd",
	"hist.override_expired_offline": "Handbediening afgelopen terwijl het apparaat offline was",
	"hist.pause_ended": "Pauze beëindigd",
	"hist.presence.absent": "niemand thuis",
	"hist.presence.present": "iemand thuis",
	"hist.presence.unknown": "geen gegevens",
	"hist.presence_changed": "Aanwezigheid: {from} → {to}",
	"hist.reason.added": "nieuw in de groep",
	"hist.reason.automation_on": "automatische modus ingeschakeld",
	"hist.reason.back_online": "apparaat terug",
	"hist.reason.clear_override": "terug naar automatische modus",
	"hist.reason.config_saved": "instellingen opgeslagen",
	"hist.reason.dawn": "dageraad (+ 30 min)",
	"hist.reason.direct": "direct commando",
	"hist.reason.early_off_time": "eerder uit",
	"hist.reason.echo_correction": "correctie na terugmelding",
	"hist.reason.other": "andere reden",
	"hist.reason.pause_ended": "pauze beëindigd",
	"hist.reason.plan": "schema",
	"hist.reason.presence": "aanwezigheid",
	"hist.reason.reconcile": "afstemming op het plan",
	"hist.reason.release": "vrijgave",
	"hist.reason.restored": "groep hersteld",
	"hist.reason.retry": "nieuwe poging",
	"hist.reason.retry_dropped": "nieuwe poging geannuleerd",
	"hist.reason.season_end": "seizoen beëindigd",
	"hist.reason.temporary": "tijdelijk commando",
	"hist.reason.temporary_ended": "“Tijdelijk” beëindigd",
	"hist.reason.temporary_restore": "stand vóór “Tijdelijk”",
	"hist.release": "Vrijgegeven",
	"hist.skip.away": "niemand thuis",
	"hist.skip.early_end": "subgroep eindigt eerder",
	"hist.skip.early_off_present": "eerder uit omdat er iemand thuis is",
	"hist.skip.manual": "handbediening",
	"hist.skip.missing": "apparaat ontbreekt",
	"hist.skip.not_controlled": "groep wordt nu niet aangestuurd",
	"hist.skip.not_today": "vandaag geen tijdvenster",
	"hist.skip.on_schedule": "al volgens schema",
	"hist.skip.other": "andere reden",
	"hist.skip.retry_obsolete": "nieuwe poging achterhaald",
	"hist.skip.schedule": "schema zegt iets anders",
	"hist.skip.send_obsolete": "achterhaald vóór verzenden",
	"hist.skip.temporary": "“Tijdelijk” gaat voor",
	"hist.skip.window_excluded": "tijdvenster geldt vandaag niet",
	"hist.skipped": "{what, select, on {Inschakelen} off {Uitschakelen} other {Commando}} overgeslagen – {reason}",
	"hist.temporary_dropped_offline": "Tijdelijk commando vervallen terwijl het apparaat offline was",
	"hist.temporary_ended": "Tijdelijk commando beëindigd",
	"hist.unavailable": "Apparaat niet bereikbaar",
	"hist.waiting_stagger": "Wacht op zijn beurt in de reeks",
	"history.all_groups": "Alle groepen",
	"history.config_only": "Alleen configuratiewijzigingen",
	"history.empty": "Nog niets vastgelegd.",
	"history.filter": "Filteren",
	"history.group": "Groep",
	"history.only_deviations": "Alleen afwijkingen en problemen",
	"history.unknown_user": "onbekend",
	"legend.now": "nu {time}",
	"legend.soll": "gepland aan",
	"light_profile.add": "Lamp toevoegen…",
	"light_profile.add_point": "Punt toevoegen",
	"light_profile.both": "Kleur en helderheid",
	"light_profile.brightness": "Alleen helderheid",
	"light_profile.brightness_pct": "Helderheid (%)",
	"light_profile.color_only": "Alleen kleur",
	"light_profile.controls": "Te regelen waarden",
	"light_profile.fixed": "Vaste waarde",
	"light_profile.help": "Zonder lichtprofiel schakelt de planner de lampen alleen aan en uit. Met een profiel verandert hij alleen de waarden die je kiest. Eén punt geeft een vaste waarde; meerdere punten zorgen voor een geleidelijke verandering, met elke minuut een update.",
	"light_profile.none": "Alleen aan/uit",
	"light_profile.point": "{percent}% van het tijdvenster",
	"light_profile.remove": "Lichtprofiel voor {name} verwijderen",
	"light_profile.remove_point": "Punt verwijderen: {point}",
	"light_profile.rgb": "Kleur",
	"light_profile.title": "Lichtprofielen",
	"master.pause": "Alles pauzeren",
	"master.pause_text": "Zolang de hoofdschakelaar uit staat, wordt er niets automatisch geschakeld. Directe commando's werken wel. Groepen houden hun eigen instellingen.",
	"master.paused": "gepauzeerd",
	"master.resume": "Hervatten",
	"master.resume_text": "Alle aangestuurde groepen worden meteen op hun plan afgestemd.",
	"master.running": "actief",
	"master.title": "Automatische modus (alle groepen)",
	"names.none": "Geen namen om te wissen in deze selectie.",
	"names.reset_subgroup": "Namen van deze subgroep resetten\xA0…",
	"names.scope": "Welke namen?",
	"names.scope_group": "Hele groep",
	"names.scope_main": "Alleen hoofdgroep (zonder subgroepen)",
	"names.scope_member": "Eén apparaat",
	"names.scope_subgroup": "Subgroep {name}",
	"nav.groups": "Groepen",
	"nav.history": "Geschiedenis",
	"nav.overview": "Overzicht",
	"nav.search": "Zoeken",
	"notice.conflict": "{device} zit in twee actieve groepen.",
	"notice.count": "{n, plural, one {# melding} other {# meldingen}}",
	"notice.failed": "Schakelen van {device} is na meerdere pogingen mislukt.",
	"notice.manual": "{device} is op het apparaat of buiten Home Assistant geschakeld.",
	"notice.manual_automation": "{device} is door een andere automatisering geschakeld.",
	"notice.missing": "{device} bestaat niet meer in Home Assistant (groep {group}).",
	"notice.more": "{n, plural, one {nog #} other {nog #}}",
	"notice.none": "Niets te melden.",
	"notice.offline": "{device} is niet bereikbaar – wordt ingeschakeld zodra het terug is.",
	"notice.source": "Een aanwezigheidsbron is niet bereikbaar ({device}).",
	"notice.title": "Meldingen",
	"occasion.fasching": "Carnaval",
	"occasion.feier": "Feest",
	"occasion.fruehling": "Lente",
	"occasion.ganzjaehrig": "Hele jaar",
	"occasion.halloween": "Halloween",
	"occasion.herbst": "Herfst",
	"occasion.ostern": "Pasen",
	"occasion.sommer": "Zomer",
	"occasion.sonstiges": "Overig",
	"occasion.weihnachten": "Kerst",
	"occasion.winter": "Winter",
	"overview.day_choice": "Dag kiezen",
	"overview.device_note": "{device}: {note}",
	"overview.empty_text": "Maak een groep voor je deco-stekkers en -lampen, stel in wanneer ze branden, en de groep doet de rest.",
	"overview.empty_title": "Nog geen decogroep",
	"overview.group_plan": "Schema voor {name} op {day}",
	"overview.hold": "{reason, select, master_off {Automatische modus voor alle groepen uit} paused_until {Automatische modus gepauzeerd tot {until}} off_season {Buiten het seizoen} subgroup_paused {Automatische modus van de subgroep uit} other {Automatische modus uit}}. Hier alleen aan of uit, zonder eindtijd.",
	"overview.master_off": "De automatische modus is gepauzeerd: er wordt niets automatisch geschakeld.",
	"overview.no_devices": "Nog geen apparaten in deze groep.",
	"overview.offline": "{device} is offline.",
	"overview.only_noteworthy": "Alleen opvallende groepen",
	"overview.part_manual": "Met de hand geschakeld.",
	"overview.pick_day": "Datum kiezen",
	"overview.plan_loading": "Schema wordt geladen…",
	"overview.plan_retry": "Schema kan niet worden geladen – probeer het opnieuw",
	"overview.presence_effect": "De aanwezigheidsregel beïnvloedt het in- en uitschakelen op deze dag.",
	"overview.presence_future": "Aanwezigheid kan het schakelen beïnvloeden. Het effect hiervan op deze dag is nog niet bekend.",
	"overview.presence_no_effect": "Er is tot nu toe geen effect van de aanwezigheidsregel op deze dag waargenomen.",
	"overview.presence_off": "{time} · {device}: Uitschakelopdracht op basis van de aanwezigheidsregel.",
	"overview.presence_on": "{time} · {device}: Inschakelopdracht op basis van de aanwezigheidsregel.",
	"overview.presence_skipped": "{time} · {device}: Geplande schakeling overgeslagen vanwege de aanwezigheidsregel.",
	"overview.sub_past": "{date} · terugblik",
	"overview.sub_plan": "{date} · alleen planning",
	"overview.sub_today": "{date} · vandaag",
	"overview.temp_all": "Tijdelijk {state, select, on {aan} other {uit}}: automatische modus onderbroken tot {until}.",
	"overview.temp_part": "{name} tijdelijk {state, select, on {aan} other {uit}}: automatische modus onderbroken tot {until}.",
	"overview.temp_some": "{n, plural, one {# apparaat} other {# apparaten}} tijdelijk {state, select, on {aan} other {uit}}: automatische modus daarvoor onderbroken tot {until}.",
	"overview.today": "Vandaag",
	"overview.tomorrow": "Morgen",
	"overview.yesterday": "Gisteren",
	"panel.admin_only": "Alleen beheerders kunnen Decor Scheduler gebruiken.",
	"panel.error": "De gegevens konden niet worden geladen.",
	"panel.menu": "Zijbalk openen",
	"panel.retry": "Opnieuw proberen",
	"panel.title": "Deco",
	"pattern.and": "en",
	"pattern.between": "tussen",
	"pattern.fixed": "Vast",
	"pattern.interval": "Tussentijd",
	"pattern.jitter": "Willekeurige verschuiving van de starttijd ±",
	"pattern.like_on": "zoals aan",
	"pattern.off_like_on": "Uitschakelen zoals inschakelen",
	"pattern.random": "Willekeurige volgorde",
	"pattern.random_interval": "Willekeurig",
	"pattern.reverse": "Volgorde omdraaien bij uitschakelen",
	"pattern.sequential": "Na elkaar",
	"pattern.simultaneous": "Allemaal tegelijk",
	"presence.absent_after": "Afwezig als niets wordt gedetecteerd gedurende",
	"presence.add_helper": "Helper",
	"presence.add_motion": "Bewegings-/aanwezigheidssensor",
	"presence.add_tracker": "Persoon / tracker",
	"presence.bedroom_hint": "Gewone bewegingssensoren zien slapers niet – gebruik in slaapkamers een persoon uit Home Assistant of een mmWave-aanwezigheidssensor.",
	"presence.change": "Entiteit kiezen: {name}",
	"presence.choose": "Kiezen\xA0…",
	"presence.early_off_at": "Tijd voor eerder uit",
	"presence.early_off_when_present": "Eerder uit als er iemand thuis is",
	"presence.early_off_when_present_hint": "Vanaf de gekozen tijd: iemand thuis → uit; niemand thuis → blijft aan tot het normale einde.",
	"presence.kind_helper": "Helper",
	"presence.kind_motion": "Bewegings- of aanwezigheidssensor",
	"presence.kind_tracker": "Persoon / tracker",
	"presence.more": "{n, plural, one {Nog # resultaat} other {Nog # resultaten}}: verfijn de zoekopdracht.",
	"presence.need_source": "Voeg minstens één bron toe, anders kan dit niet worden opgeslagen.",
	"presence.none": "Maakt niet uit",
	"presence.none_hint": "Alleen het schema telt.",
	"presence.none_summary": "Maakt niet uit",
	"presence.only_when_present": "Alleen als er iemand thuis is",
	"presence.only_when_present_hint": "Niemand thuis → uit; iemand komt terug → weer aan.",
	"presence.present_when": "Telt als thuis als",
	"presence.remove_source_of": "Bron {name} verwijderen",
	"presence.rule": "Regel",
	"presence.search": "Zoeken op naam of entiteit",
	"presence.sources": "Bronnen (één is genoeg)",
	"presence.tracker_note": "Telt als afwezig na minstens 10\xA0min niet thuis.",
	"presence.when_off": "het uit is",
	"presence.when_on": "het aan is",
	"reason.away": "Uit – niemand thuis (venster tot {until})",
	"reason.early_end": "Uit – subgroep eindigt eerder (tot {until})",
	"reason.early_off_present": "Uit – iemand thuis na de tijd voor eerder uit (venster tot {until})",
	"reason.manual": "{state, select, on {Aan} off {Uit} other {–}} – {source, select, user {met de hand geschakeld (in Home Assistant)} automation {door een automatisering geschakeld (telt als handbediening)} other {op het apparaat of buiten Home Assistant geschakeld}}; handbediening sinds {since}, geldig tot {until}",
	"reason.missing": "Ontbreekt – {entity} bestaat niet meer in Home Assistant",
	"reason.not_controlled.master_off": "Niet aangestuurd – hoofdschakelaar uit (automatische modus voor alle groepen gepauzeerd)",
	"reason.not_controlled.off_season": "Niet aangestuurd – buiten het seizoen (volgende start {until})",
	"reason.not_controlled.paused": "Niet aangestuurd – automatische modus van de groep gepauzeerd",
	"reason.not_controlled.paused_until": "Niet aangestuurd – gepauzeerd tot {until}",
	"reason.not_controlled.subgroup_paused": "Niet aangestuurd – automatische modus van de subgroep gepauzeerd",
	"reason.not_today": "Uit – vandaag geen tijdvenster",
	"reason.on_schedule": "Aan – tijdvenster tot {until}",
	"reason.presence_unclear": "aanwezigheid onduidelijk – schema geldt",
	"reason.schedule": "Uit – buiten de tijdvensters",
	"reason.temporary": "{state, select, on {Aan} off {Uit} other {–}} – tijdelijk tot {until}",
	"reason.unknown": "Onbekende reden ({code})",
	"reason.window_excluded": "Uit – dit tijdvenster wordt niet door de subgroep gebruikt",
	"release.archive_mode": "Met of zonder apparaten",
	"release.do_archive": "Archiveren",
	"release.do_delete": "Verwijderen",
	"release.do_remove-member": "Verwijderen",
	"release.res_already_off": "was al uit",
	"release.res_not_reached": "apparaat niet bereikbaar",
	"release.res_sent": "uit bevestigd",
	"release.result": "Resultaat per apparaat",
	"release.text_archive": "De groep {name} schakelt niet meer en geeft haar apparaten vrij.",
	"release.text_delete": "De groep {name} wordt definitief verwijderd.",
	"release.text_remove-member": "{name} wordt uit deze groep vrijgegeven.",
	"release.title_archive": "{name} archiveren",
	"release.title_delete": "{name} verwijderen",
	"release.title_remove-member": "{name} verwijderen",
	"release.turn_off": "Apparaten nu uitschakelen",
	"release.turn_off_hint": "Eén enkel commando naar de bereikbare apparaten; later wordt niets herhaald.",
	"release.with_devices": "Met apparaten",
	"release.with_devices_hint": "Apparatenlijst en deconamen blijven bewaard.",
	"release.without_devices": "Zonder apparaten",
	"release.without_devices_hint": "Alleen de instellingen blijven.",
	"replace.btn": "Vervangen\xA0…",
	"replace.btn_of": "{name} vervangen",
	"replace.busy": "Zit al in een actieve groep – verwijder het daar eerst.",
	"replace.do": "Hierdoor vervangen",
	"replace.hint": "Het nieuwe apparaat neemt deconaam, subgroep en positie over. Het mag niet in een andere actieve groep zitten.",
	"replace.self": "Huidig apparaat",
	"replace.title": "{name} vervangen",
	"search.active": "Actieve groep",
	"search.also_archive": "Ook in het archief: {group}",
	"search.archive": "Alleen in het archief",
	"search.assign_text": "Aan welke groep moet {device} worden toegevoegd?",
	"search.blocked_by_groups": "Geblokkeerd: een lid van deze HA-groep zit in een andere groep.",
	"search.free": "Niet toegewezen",
	"search.hint": "Deconamen, namen in Home Assistant, ruimtes – ook eerdere.",
	"search.none": "Niets gevonden.",
	"search.only_archive": "Alleen in het archief: {group}",
	"search.placeholder": "Apparaten zoeken",
	"search.short": "Apparaat zoeken",
	"search.title": "Apparaat zoeken",
	"search.to_group": "Naar groep\xA0…",
	"season.devices_on": "{n, plural, one {# apparaat staat aan} other {# apparaten staan aan}}",
	"season.end": "Seizoen beëindigen",
	"season.end_effect": "Pauzeert de automatische modus en wist de deconamen van de gekozen groepen.",
	"season.end_title": "Seizoen beëindigen: {occasion}",
	"season.has_own_season": "Heeft een eigen seizoen en rust vanaf {date} sowieso vanzelf; beëindigen schakelt de automatische modus uit, zodat die volgend jaar niet vanzelf start.",
	"season.none": "Geen passende groepen.",
	"season.paused_hold": "Gepauzeerde groepen houden hun apparaten bezet. Archiveer de groep om ze vrij te geven.",
	"season.start": "Seizoen starten",
	"season.start_effect": "Schakelt de automatische modus weer in en stemt de apparaten af op het plan. Vul daarna de deconamen in.",
	"season.start_title": "Seizoen starten: {occasion}",
	"settings.changes": "{n, plural, one {# wijziging} other {# wijzigingen}}",
	"settings.dawn": "Dageraadregel",
	"settings.dawn_hint": "Apparaten die buiten alle vensters met de hand zijn ingeschakeld, gaan uit bij zonsopkomst + 30\xA0min.",
	"settings.docs": "Documentatie",
	"settings.echo": "Echovenster",
	"settings.echo_hint": "Zo lang na een eigen schakelopdracht geldt een passende reactie van het apparaat als bevestiging en niet als schakelen met de hand. Verhoog dit bij trage apparaten.",
	"settings.group_removed": "verwijderde groep",
	"settings.history_days": "Geschiedenis (dagen)",
	"settings.history_days_hint": "Zo lang blijven schakelingen en wijzigingen in de geschiedenis staan. Oudere items worden verwijderd.",
	"settings.no_changes": "geen wijziging",
	"settings.restore": "Deze stand herstellen",
	"settings.restore_affects": "Schakelt meteen: {devices}",
	"settings.restore_affects_none": "Geen apparaat schakelt meteen.",
	"settings.restore_errors": "Deze stand kan niet worden hersteld:",
	"settings.restore_removes": "Groepen die hierbij worden verwijderd:",
	"settings.restore_runtime": "Pauzes, handbediening en tijdelijke commando's worden nooit hersteld.",
	"settings.restore_skipped": "Overgeslagen (gearchiveerd – herstellen via het archief):",
	"settings.restore_stale": "De configuratie is intussen gewijzigd – voorbeeld bijgewerkt.",
	"settings.restore_text": "Stand van {time} herstellen: {summary}",
	"settings.settle": "Rusttijd na start",
	"settings.settle_hint": "Wachttijd na een herstart van Home Assistant, zodat alle apparaten zich kunnen melden. Daarna brengt de automatische modus alles in lijn met het plan.",
	"settings.state_off": "uit",
	"settings.state_on": "aan",
	"settings.title": "Instellingen",
	"settings.tour": "Introductie en rondleiding",
	"settings.undo": "Wijzigingen ongedaan maken",
	"settings.undo_empty": "Geen eerdere standen.",
	"status.away": "Uit – niemand thuis",
	"status.early_off": "Eerder uit – iemand thuis",
	"status.manual_off": "Handmatig (uit)",
	"status.manual_on": "Handmatig (aan)",
	"status.no_devices": "Geen apparaten",
	"status.not_today": "Vandaag geen venster",
	"status.off_schedule": "Uit",
	"status.off_season": "Buiten het seizoen",
	"status.on_schedule": "Aan",
	"status.partly_manual": "Deels handmatig",
	"status.paused": "Gepauzeerd",
	"status.problem": "Probleem",
	"status.switching": "Schakelt",
	"status.temporary": "Tijdelijk",
	"template.all_night": "Hele nacht",
	"template.apply": "Sjabloon toepassen",
	"template.ask_text": "{n, plural, one {De vensters worden vervangen. Deze subgroepinstelling vervalt:} other {De vensters worden vervangen. Deze # subgroepinstellingen vervallen:}}",
	"template.ask_title": "Sjabloon {name} toepassen?",
	"template.ask_undo": "Tot je opslaat, kun je dit ongedaan maken.",
	"template.custom": "Eigen",
	"template.early_before": "{n}\xA0min vóór het einde van de groep",
	"template.evening": "'s Avonds",
	"template.loss_early": "{subgroup}: eerder uit in venster {window} ({what})",
	"template.loss_excluded": "{subgroup}: venster {window} was uitgezet",
	"template.morning_evening": "Ochtend en avond",
	"timed.custom": "Anders\xA0…",
	"timed.date": "Datum",
	"timed.do_temporary": "Instellen",
	"timed.ends_at": "Einde: {when}",
	"timed.for": "Voor",
	"timed.off": "Uit",
	"timed.on": "Aan",
	"timed.problem_duration_invalid": "Kies een duur.",
	"timed.problem_too_far": "Dat ligt te ver in de toekomst.",
	"timed.problem_until_in_past": "Dit tijdstip ligt in het verleden.",
	"timed.problem_until_missing": "Kies een datum en een tijd.",
	"timed.state": "Schakelen",
	"timed.temporary_btn": "Tijdelijk aan/uit\xA0…",
	"timed.temporary_note": "Daarna geldt het plan weer (of de vorige stand als de groep niet wordt aangestuurd). Wie het apparaat met de hand schakelt, beëindigt het voor dat apparaat.",
	"timed.temporary_title": "Tijdelijk: {name}",
	"timed.time": "Tijd",
	"timed.until": "Of tot een tijdstip",
	"timed.until_pick": "Tot datum en tijd",
	"toast.added": "Apparaat toegevoegd",
	"toast.archived": "Groep gearchiveerd",
	"toast.cleared": "Terug naar automatische modus",
	"toast.created": "Groep aangemaakt",
	"toast.deleted": "Groep verwijderd",
	"toast.device_added_draft": "Toegevoegd – sla op om toe te passen",
	"toast.duplicated": "Groep gedupliceerd",
	"toast.master_off": "Automatische modus gepauzeerd",
	"toast.master_on": "Automatische modus hervat",
	"toast.moved": "Apparaat verplaatst",
	"toast.names_reset": "Deconamen gewist",
	"toast.removed": "Apparaat verwijderd",
	"toast.replaced": "Apparaat vervangen",
	"toast.restored": "Groep hersteld",
	"toast.restored_config": "Stand hersteld",
	"toast.saved": "Opgeslagen",
	"toast.season_ended": "Seizoen beëindigd",
	"toast.season_started": "Seizoen gestart",
	"toast.switched_off": "Uitgeschakeld",
	"toast.switched_on": "Ingeschakeld",
	"toast.template_applied": "Sjabloon toegepast – de vensters zijn vervangen.",
	"toast.template_saved": "Sjabloon opgeslagen",
	"toast.temporary": "Tijdelijk commando ingesteld",
	"tour.choose": "Zal ik je rondleiden?",
	"tour.demo_banner": "Demomodus – niets wordt opgeslagen of geschakeld",
	"tour.demo_note": "Demomodus: er is niets gewijzigd.",
	"tour.done": "Klaar",
	"tour.end": "Beëindigen",
	"tour.idea1": "Deco komt en gaat, je instellingen blijven.",
	"tour.idea1_title": "Deco komt en gaat",
	"tour.idea2": "Jij zegt wanneer welke deco brandt – de groep doet de rest, ook na een herstart of een storing in het draadloze netwerk.",
	"tour.idea2_title": "Jij zegt wanneer",
	"tour.idea3": "Brandt iets niet, dan staat er direct naast waarom.",
	"tour.idea3_title": "Altijd een reden",
	"tour.later": "Straks",
	"tour.long": "Uitgebreide rondleiding (14 stappen)",
	"tour.s_archive": "Gearchiveerde groepen schakelen nooit en geven hun apparaten vrij.",
	"tour.s_archive_title": "Het archief",
	"tour.s_automation": "Uitschakelen pauzeert de groep. Directe commando's blijven werken.",
	"tour.s_automation_title": "Automatische modus van een groep",
	"tour.s_dashboard": "Voor anderen in huis volstaat een gewoon dashboard met de groepsschakelaars en de status – zonder beheerdersrechten.",
	"tour.s_dashboard_title": "Dashboards",
	"tour.s_editor": "Stel onder ‘Wanneer’ voor elke lamp binnen een tijdvenster een vaste kleur en helderheid in, of een geleidelijke verandering.",
	"tour.s_editor_title": "De groepseditor",
	"tour.s_groups": "Hier zet je de automatische modus van elke groep aan of uit. Tik op de naam om de groep te bewerken.",
	"tour.s_groups_title": "Groepen",
	"tour.s_help": "Met deze knop open je de introductie op elk moment opnieuw.",
	"tour.s_help_title": "Hulp",
	"tour.s_history": "Alles wat de groepen hebben besloten, ook overgeslagen schakelingen.",
	"tour.s_history_title": "Geschiedenis",
	"tour.s_manual": "Schakelt iemand een apparaat met de hand, dan blijft die stand gelden tot het volgende geplande schakelmoment van dat apparaat.",
	"tour.s_manual_title": "Handbediening",
	"tour.s_names": "Geef elke stekker een tijdelijke naam zoals “Raamsterren”. In de editor kun je ze per groep resetten.",
	"tour.s_names_title": "Deconamen",
	"tour.s_overview": "Bekijk één schema per groep en de belangrijkste mededelingen.",
	"tour.s_overview_title": "Het overzicht",
	"tour.s_search": "Zoek een apparaat en zie waar het bij hoort.",
	"tour.s_search_title": "Zoeken",
	"tour.s_season": "Na kerst beëindig je het seizoen: de automatische modus wordt gepauzeerd en de deconamen worden gewist. Volgend jaar start je het seizoen weer.",
	"tour.s_season_title": "Seizoen beëindigen en starten",
	"tour.s_statusline": "Meldingen laten je bijvoorbeeld weten welke apparaten niet bereikbaar zijn.",
	"tour.s_statusline_title": "De statusregel",
	"tour.s_temporary": "Deze schakelaar zet de groep voor een bepaalde duur of tot een tijdstip aan of uit. Daarna geldt het plan weer. Staat de automatische modus uit, dan schakelt hij alleen aan en uit.",
	"tour.s_temporary_title": "Tijdelijk aan of uit",
	"tour.s_timebar": "De balk geeft aan wanneer de groep volgens het schema aan staat.",
	"tour.s_timebar_title": "De 24-uursbalk",
	"tour.short": "Korte rondleiding (5 stappen)",
	"tour.step": "Stap {n} van {total}",
	"tour.title": "Introductie",
	"winskip.other": "andere reden",
	"winskip.out_of_season": "buiten het seizoen",
	"winskip.sun_event_missing": "de vereiste zonsopkomst of zonsondergang vindt die dag niet plaats",
	"winskip.weekday": "niet op deze weekdag",
	"winskip.window_empty": "het einde ligt niet na het begin",
	"winskip.window_invalid": "de grenzen spreken elkaar tegen",
	"winskip.window_too_long": "het venster zou langer dan 24 uur zijn"
}, Ti = /* @__PURE__ */ t({ default: () => Ei }), Ei = {
	"archive.auto_on": "Od razu włącz automatykę",
	"archive.blocked_note": "Najpierw rozwiąż {n, plural, one {# konflikt} few {# konflikty} many {# konfliktów} other {# konfliktu}}.",
	"archive.conflict_in": "{device} jest w grupie {group}",
	"archive.conflict_via": "(przez {device})",
	"archive.conflicts_title": "Zablokowane: {n, plural, one {# urządzenie jest już w aktywnej grupie} few {# urządzenia są już w aktywnych grupach} many {# urządzeń jest już w aktywnych grupach} other {# urządzenia jest już w aktywnych grupach}}",
	"archive.devices": "{n, plural, one {# urządzenie} few {# urządzenia} many {# urządzeń} other {# urządzenia}}",
	"archive.empty": "Archiwum jest puste.",
	"archive.keep": "Zachowaj",
	"archive.missing_title": "{n, plural, one {# urządzenie już nie istnieje w HA} few {# urządzenia już nie istnieją w HA} many {# urządzeń już nie istnieje w HA} other {# urządzenia już nie istnieje w HA}}",
	"archive.move_here": "Przenieś tutaj",
	"archive.move_marked": "Przy przywracaniu zostanie przeniesione tutaj (tam usunięte bez wyłączania).",
	"archive.preview_none": "Nic nie przełączy się od razu.",
	"archive.preview_off": "Nic się nie przełączy – automatyka pozostanie wyłączona, dopóki jej nie włączysz.",
	"archive.preview_title": "Od razu przełączy się:",
	"archive.remove": "Usuń",
	"archive.remove_there": "Usuń tam",
	"archive.restore": "Przywróć",
	"archive.restore_note": "Stare pauzy, tryby ręczne i polecenia tymczasowe nigdy nie wracają.",
	"archive.restore_title": "Przywróć {name}",
	"archive.since": "od {date}",
	"archive.title": "Archiwum ({n})",
	"archive.will_keep": "Zostaje w grupie i jest oznaczone jako brakujące.",
	"archive.will_remove": "Zostanie usunięte po przywróceniu.",
	"archive.will_replace": "Po przywróceniu zostanie zastąpione przez {name}.",
	"chain.controlled": "Grupa jest sterowana (przełącznik, automatyka, pauza, sezon)",
	"chain.early_end": "Wcześniejszy koniec podgrupy nie nastąpił",
	"chain.exists": "Urządzenie istnieje w HA",
	"chain.manual": "Brak trybu ręcznego",
	"chain.on": "Poza tym wł.",
	"chain.presence": "Obecność na to pozwala",
	"chain.temporary": "Brak polecenia tymczasowego",
	"chain.window": "W oknie czasowym",
	"check.duplicate_id": "Identyfikator powtarza się więcej niż raz.",
	"check.early_end_later_than_group": "Podgrupa nie może kończyć się później niż grupa.",
	"check.early_off_never_effective": "„Wyłącz wcześniej” nigdy nie wypada w oknie czasowym, więc nigdy nie działa.",
	"check.early_off_without_time": "„Wyłącz wcześniej, gdy ktoś jest w domu” wymaga godziny.",
	"check.end_before_start": "Koniec sezonu wypada przed jego początkiem.",
	"check.group_archived": "Grupa jest zarchiwizowana.",
	"check.invalid": "Nieprawidłowe ustawienie.",
	"check.invalid_anchor": "Data odniesienia w sezonie jest nieprawidłowa.",
	"check.invalid_day": "Ten miesiąc nie ma takiego dnia (sezon).",
	"check.invalid_entity": "Urządzeniami dekoracji mogą być tylko przełączniki i światła.",
	"check.invalid_id": "Nieprawidłowy identyfikator grupy.",
	"check.invalid_interval": "Odstęp między kolejnymi przełączeniami jest nieprawidłowy (dotyczy włączania i wyłączania).",
	"check.invalid_month": "Miesiąc w sezonie jest nieprawidłowy.",
	"check.invalid_time": "Podaj godziny bez strefy czasowej.",
	"check.invalid_weekdays": "Wybierz co najmniej jeden dzień tygodnia.",
	"check.light_profile_needs_light": "Profile oświetlenia są dostępne wyłącznie dla opraw oświetleniowych.",
	"check.light_profile_unknown_member": "Profil oświetlenia odnosi się do nieznanego urządzenia.",
	"check.longer_than_a_year": "Sezon jest dłuższy niż rok.",
	"check.member_conflict": "Urządzenie jest już w innej aktywnej grupie.",
	"check.negative_jitter": "Losowe odchylenie nie może być ujemne.",
	"check.not_before_after_not_after": "„Nie wcześniej niż” jest po „nie później niż”.",
	"check.offset_too_large": "Przesunięcie dni w sezonie jest zbyt duże.",
	"check.other": "Nieprawidłowe ustawienie.",
	"check.out_of_range": "Wartość liczbowa wykracza poza dozwolony zakres.",
	"check.own_entity": "Przełączniki samego Decor Scheduler nie mogą być urządzeniami dekoracji.",
	"check.presence_without_source": "Reguła obecności wymaga źródła.",
	"check.schema": "Nieprawidłowe dane.",
	"check.stale_revision": "Konfiguracja została w międzyczasie zmieniona. Wczytaj ponownie.",
	"check.unknown_subgroup": "Urządzenie odwołuje się do nieistniejącej podgrupy.",
	"check.unknown_window": "Podgrupa odwołuje się do nieistniejącego okna czasowego.",
	"check.window_never_valid": "To okno czasowe jest pomijane każdego dnia (koniec nigdy nie jest po początku).",
	"common.back": "Wstecz",
	"common.cancel": "Anuluj",
	"common.close": "Zamknij",
	"common.loading": "Wczytywanie\xA0…",
	"common.minus1": "1 mniej",
	"common.minus30s": "30 sekund mniej",
	"common.minus5": "5 minut mniej",
	"common.next": "Dalej",
	"common.plus1": "1 więcej",
	"common.plus30s": "30 sekund więcej",
	"common.plus5": "5 minut więcej",
	"common.undo": "Cofnij",
	"create.do": "Utwórz grupę",
	"create.template": "Szablon",
	"date.advent_1": "1. niedziela Adwentu",
	"date.day": "Dzień",
	"date.days": "dni",
	"date.easter_sunday": "Wielkanoc",
	"date.fixed": "Stała data",
	"date.month": "Miesiąc",
	"device.actions": "Akcje",
	"device.chain": "Łańcuch decyzji teraz",
	"device.clear": "Wróć do automatyki",
	"device.control": "Sterowanie: {value}",
	"device.controlled": "grupa jest sterowana",
	"device.events": "Zdarzenia: {date}",
	"device.in_archive": "Tylko w archiwum: {group}",
	"device.missing_hint": "To urządzenie już nie istnieje w Home Assistant. Zastąp je nowym (nazwa, podgrupa i pozycja zostają) albo usuń.",
	"device.no_events": "Brak zdarzeń tego dnia.",
	"device.open": "Otwórz szczegóły: {name}",
	"device.remove": "Usuń z grupy",
	"device.turn_off": "Wyłącz teraz",
	"device.turn_on": "Włącz teraz",
	"device.unassigned": "To urządzenie nie jest w żadnej aktywnej grupie.",
	"device.week": "Ostatnie 7 dni",
	"discard.leave": "Odrzuć",
	"discard.stay": "Edytuj dalej",
	"discard.text": "Zmiany w tej grupie nie są jeszcze zapisane.",
	"discard.title": "Odrzucić zmiany?",
	"edge.clock": "Godzina",
	"edge.not_after": "Nie później niż",
	"edge.not_before": "Nie wcześniej niż",
	"edge.sunrise": "Wschód słońca",
	"edge.sunset": "Zachód słońca",
	"edge.time": "Godzina zegarowa",
	"editor.add": "Dodaj",
	"editor.add_devices": "Urządzenia",
	"editor.add_subgroup": "Podgrupa",
	"editor.add_window": "Okno czasowe",
	"editor.advanced": "Pokaż ustawienia zaawansowane",
	"editor.already_here": "już tutaj",
	"editor.as_text": "Pokaż jako tekst",
	"editor.clear_all": "Wszystkie do automatyki",
	"editor.computed": "= {start}–{end} dziś",
	"editor.decor_name": "Nazwa dekoracji",
	"editor.device_missing": "nie istnieje w Home Assistant",
	"editor.devices": "Urządzenia ({n})",
	"editor.devices_n": "{n, plural, one {# urządzenie} few {# urządzenia} many {# urządzeń} other {# urządzenia}}",
	"editor.discard": "Odrzuć",
	"editor.early_at": "O stałej godzinie lub według słońca",
	"editor.early_before_end": "Minut przed końcem grupy",
	"editor.early_end": "Kończy wcześniej",
	"editor.early_none": "Nie",
	"editor.end": "Koniec",
	"editor.end_next_day": "Koniec następnego dnia",
	"editor.errors": "{n, plural, one {# problem} few {# problemy} many {# problemów} other {# problemu}} – nie można jeszcze zapisać",
	"editor.help_devices": "Gniazdka i światła tej grupy. Nazwa dekoracji = tymczasowa nazwa na ten sezon (nazwa w Home Assistant zostaje). Urządzenie może być tylko w jednej aktywnej grupie – „przenieś tutaj” je przejmuje. „Wymień” zastępuje zepsute gniazdko i zachowuje nazwę, podgrupę i pozycję.",
	"editor.help_how": "Jak urządzenia przełączają się na początku i końcu okna: wszystkie naraz, po kolei albo w losowej kolejności z przerwami. Pomaga przy słabej sieci radiowej.",
	"editor.help_of": "Pomoc: {name}",
	"editor.help_presence": "Obecność jest opcjonalna: tylko gdy ktoś jest w domu albo wcześniejsze wyłączenie, gdy ktoś jest w domu. Bez danych o obecności obowiązuje sam harmonogram.",
	"editor.help_preview": "Co grupa zrobi dziś, jutro lub w ciągu najbliższych 7 dni przy obecnych (także niezapisanych) ustawieniach.",
	"editor.help_subgroups": "Części grupy z własnymi regułami: odznaczanie okien, wcześniejsze wyłączenie, własna obecność. Urządzenia przypisujesz powyżej w sekcji „Urządzenia”. Plan nigdy nie włącza podgrupy poza oknami grupy.",
	"editor.help_when": "Okna czasowe, w których dekoracja świeci: stała godzina albo wschód/zachód słońca ± minuty, opcjonalnie tylko w wybrane dni tygodnia. Szablony zastępują wszystkie okna. Sezon co roku ogranicza całą grupę do zakresu dat.",
	"editor.how": "Jak",
	"editor.impact": "Po zapisaniu {n, plural, one {# urządzenie zostanie od razu dostosowane} few {# urządzenia zostaną od razu dostosowane} many {# urządzeń zostanie od razu dostosowanych} other {# urządzenia zostanie od razu dostosowane}} do planu",
	"editor.main_part": "Grupa główna",
	"editor.move_down": "Przesuń w dół",
	"editor.move_here": "Przenieś tutaj",
	"editor.move_up": "Przesuń w górę",
	"editor.name": "Nazwa",
	"editor.names_reset": "Resetuj nazwy dekoracji\xA0…",
	"editor.names_reset_do": "Usuń nazwy",
	"editor.names_reset_text": "Do usunięcia: {n, plural, one {# nazwa} few {# nazwy} many {# nazw} other {# nazwy}}. Nic nie zostanie przełączone.",
	"editor.no_devices": "Brak urządzeń",
	"editor.not_found": "Ta grupa nie istnieje.",
	"editor.occasion": "Okazja",
	"editor.off": "Wył.",
	"editor.on": "Wł.",
	"editor.presence": "Obecność",
	"editor.presence_inherit": "Jak grupa",
	"editor.presence_none": "Brak",
	"editor.presence_own": "Własne ustawienie",
	"editor.preview": "Podgląd dnia",
	"editor.preview_day_none": "Nic nie zaplanowano.",
	"editor.preview_none": "Na dziś nic nie zaplanowano",
	"editor.preview_sticky": "Dziś: wł. {on} · wył. {off}",
	"editor.preview_today": "Dziś",
	"editor.preview_tomorrow": "Jutro",
	"editor.preview_week": "7 dni",
	"editor.pv_off": "{what} wył.",
	"editor.pv_on": "{what} wł.",
	"editor.reload": "Wczytaj ponownie",
	"editor.remote_changed": "Ta grupa została zmieniona gdzie indziej. Twoje zmiany nie są jeszcze zapisane.",
	"editor.remove_device": "Usuń {name}",
	"editor.remove_subgroup_of": "Usuń podgrupę {name}",
	"editor.remove_window": "Usuń okno",
	"editor.save": "Zapisz",
	"editor.save_bar": "Zapisz",
	"editor.season": "Tylko w określonym okresie roku",
	"editor.season_from": "Od (włącznie)",
	"editor.season_hint": "Powtarza się samo co roku.",
	"editor.season_on": "sezon",
	"editor.season_suggest": "Użyj propozycji dla tej okazji",
	"editor.season_title": "Okres w roku",
	"editor.season_to": "Do (włącznie)",
	"editor.start": "Początek",
	"editor.sub_assign": "Przypisz urządzenia",
	"editor.sub_assign_hint": "Nie ma jeszcze urządzeń. Przypisz je powyżej w sekcji „Urządzenia”: wybierz podgrupę przy urządzeniu.",
	"editor.sub_auto_hint": "Wył.: automatyka nie przełącza już żadnego urządzenia tej podgrupy, nawet według godzin grupy głównej. Ręczne przełączanie nadal działa.",
	"editor.sub_auto_now": "Działa od razu, bez zapisywania.",
	"editor.sub_auto_on": "Włączaj i wyłączaj urządzenia automatycznie",
	"editor.sub_auto_unsaved": "Dostępne po zapisaniu podgrupy.",
	"editor.sub_general": "Nazwa i urządzenia",
	"editor.sub_no_rules": "brak własnych reguł",
	"editor.sub_rules_hint": "Wył.: własne reguły tej podgrupy (okna, wcześniejsze wyłączenie, obecność) są ignorowane, a jej urządzenia działają dokładnie tak jak grupa główna. Reguły pozostają zapisane.",
	"editor.sub_rules_ignored": "Reguły ignorowane",
	"editor.sub_rules_on": "Stosuj własne reguły",
	"editor.sub_without": "bez {windows}",
	"editor.subgroup": "Podgrupa",
	"editor.subgroup_name": "Nazwa podgrupy",
	"editor.subgroup_presence": "Obecność podgrupy",
	"editor.subgroup_unnamed": "Podgrupa",
	"editor.subgroup_windows": "Okna używane przez tę podgrupę",
	"editor.subgroups": "Podgrupy ({n})",
	"editor.subgroups_empty_short": "Brak – wszystko przełącza się razem",
	"editor.subgroups_explain": "Podgrupy przełączają się razem z grupą i mogą tylko ograniczać – np. wcześniej się wyłączać albo mieć własną obecność.",
	"editor.templates": "Szablony",
	"editor.unnamed": "Grupa bez nazwy",
	"editor.unsaved": "Niezapisane zmiany",
	"editor.weekdays": "Dni tygodnia",
	"editor.when": "Kiedy",
	"editor.when_none": "Brak okna czasowego",
	"editor.window_name": "Nazwa okna",
	"editor.window_skipped": "Okno dziś pominięte ({reason})",
	"editor.window_unnamed": "Okno",
	"error.device_conflict": "Urządzenie jest już w innej aktywnej grupie.",
	"error.duration_or_until": "Podaj dokładnie jedno: czas trwania albo godzinę.",
	"error.entity_required": "Wybierz urządzenie.",
	"error.error": "Coś poszło nie tak.",
	"error.group_archived": "Zarchiwizowanej grupy nie można edytować. Najpierw ją przywróć.",
	"error.group_or_config": "Błąd wewnętrzny: brak grupy lub szkicu.",
	"error.invalid_config": "Ustawienia są nieprawidłowe.",
	"error.invalid_group": "Grupa jest nieprawidłowa.",
	"error.no_dawn": "Dziś nie ma świtu (wschód słońca + 30 min): brak wschodu słońca.",
	"error.not_loaded": "Decor Scheduler nie jest załadowany.",
	"error.revision_required": "Błąd wewnętrzny: brak stanu. Wczytaj ponownie.",
	"error.same_group": "Urządzenie jest już w tej grupie.",
	"error.stale_revision": "W międzyczasie coś się zmieniło. Wczytaj ponownie i spróbuj jeszcze raz.",
	"error.unauthorized": "Tylko administratorzy mogą to zrobić.",
	"error.unknown_group": "Ta grupa już nie istnieje. Wczytaj ponownie.",
	"error.unknown_history": "Ten zapisany stan już nie istnieje.",
	"error.unknown_member": "To urządzenie nie należy już do grupy. Wczytaj ponownie.",
	"error.unknown_subgroup": "Ta podgrupa już nie istnieje. Wczytaj ponownie.",
	"error.unknown_template": "Ten szablon już nie istnieje.",
	"error.until_in_past": "Ta godzina już minęła.",
	"exec.failed": "nie powiodło się",
	"exec.pending": "czeka na potwierdzenie",
	"exec.unavailable": "nieosiągalne",
	"group.archive": "Archiwizuj",
	"group.automation": "Automatyka",
	"group.automation_of": "Automatyka: {name}",
	"group.automation_off": "wył.",
	"group.automation_on": "wł.",
	"group.automation_paused": "wstrzymana",
	"group.by_hand": "włącz lub wyłącz ręcznie",
	"group.copy_name": "{name} (kopia)",
	"group.count_on": "wł. {on} z {total}",
	"group.delete": "Usuń",
	"group.duplicate": "Duplikuj",
	"group.manual_of": "Ręczne włączanie lub wyłączanie {name}",
	"group.more": "Więcej akcji: {name}",
	"group.next": "Następne przełączenie: {when}",
	"group.next_none": "Brak zaplanowanych przełączeń",
	"group.now": "{state, select, on {Teraz wł.} other {Teraz wył.}}",
	"group.open": "Otwórz grupę {name}",
	"group.save_template": "Zapisz jako szablon",
	"group.unreachable": "Nieosiągalne: {n}",
	"groups.count": "{n, plural, one {# grupa} few {# grupy} many {# grup} other {# grupy}}",
	"groups.new": "Grupa",
	"groups.subtitle": "{groups, plural, one {# aktywna grupa} few {# aktywne grupy} many {# aktywnych grup} other {# aktywnej grupy}} · {occasions, plural, one {# okazja} few {# okazje} many {# okazji} other {# okazji}}",
	"hist.action.baseline": "stan początkowy",
	"hist.action.config_apply": "zastosowano konfigurację",
	"hist.action.entity_renamed": "zmieniono nazwę urządzenia w Home Assistant",
	"hist.action.group_archive": "zarchiwizowano grupę",
	"hist.action.group_create": "utworzono grupę",
	"hist.action.group_delete": "usunięto grupę",
	"hist.action.group_duplicate": "zduplikowano grupę",
	"hist.action.group_restore": "przywrócono grupę",
	"hist.action.group_update": "edytowano grupę",
	"hist.action.member_add": "dodano urządzenie",
	"hist.action.member_move": "przeniesiono urządzenie",
	"hist.action.member_remove": "usunięto urządzenie",
	"hist.action.member_reorder": "zmieniono kolejność",
	"hist.action.member_replace": "wymieniono urządzenie",
	"hist.action.member_set": "edytowano urządzenie",
	"hist.action.names_reset": "zresetowano nazwy dekoracji",
	"hist.action.other": "zmiana",
	"hist.action.restore": "przywrócono wcześniejszy stan",
	"hist.action.season_end": "zakończono sezon",
	"hist.action.season_start": "rozpoczęto sezon",
	"hist.action.settings": "zmieniono ustawienia",
	"hist.back_online": "Urządzenie znów osiągalne",
	"hist.command": "Przełączono: {state, select, on {wł.} off {wył.} other {?}} ({reason})",
	"hist.config": "Zmieniono konfigurację: {action}",
	"hist.debounce": "Urządzenie zgłasza {state, select, on {wł.} off {wył.} other {zmianę}} – chwila oczekiwania, czy tak zostanie",
	"hist.external_ignored": "Zignorowano przełączenie z zewnątrz, grupa nie jest sterowana ({source, select, user {użytkownik} automation {automatyzacja} other {na urządzeniu lub poza HA}})",
	"hist.failed": "{state, select, on {Włączanie} off {Wyłączanie} other {Przełączanie}} nie powiodło się",
	"hist.ha_start": "Uruchomiono Home Assistant",
	"hist.ha_stop": "Zatrzymano Home Assistant",
	"hist.history_gap_offline": "Home Assistant był wyłączony – pominięte przełączenia zostaną nadrobione",
	"hist.history_gap_unknown": "Home Assistant zatrzymał się nieoczekiwanie – czas przestoju nieznany, pominięte przełączenia zostaną nadrobione",
	"hist.manual_detected": "{state, select, on {Włączono} off {Wyłączono} other {Przełączono}} z zewnątrz ({source, select, user {przez użytkownika} automation {przez automatyzację} other {na urządzeniu lub poza Home Assistant}}) – tryb ręczny",
	"hist.member_conflict": "Urządzenie w dwóch grupach",
	"hist.not_reached": "Urządzenie nieosiągalne ({reason})",
	"hist.offline": "Nieosiągalne podczas {state, select, on {włączania} off {wyłączania} other {przełączania}} ({reason})",
	"hist.ov.absence_began": "nikogo już nie ma w domu",
	"hist.ov.dawn": "świt (+ 30 min)",
	"hist.ov.early_off_time": "wcześniejsze wyłączenie",
	"hist.ov.max_48h": "po 48 godzinach",
	"hist.ov.switch_point": "następny punkt przełączenia",
	"hist.override_dropped": "Odrzucono tryb ręczny, grupa nie jest sterowana",
	"hist.override_ended": "Tryb ręczny zakończony ({reason})",
	"hist.override_ended_plain": "Tryb ręczny zakończony",
	"hist.override_expired_offline": "Tryb ręczny wygasł, gdy urządzenie było offline",
	"hist.pause_ended": "Pauza zakończona",
	"hist.presence.absent": "nikogo w domu",
	"hist.presence.present": "ktoś w domu",
	"hist.presence.unknown": "brak danych",
	"hist.presence_changed": "Obecność: {from} → {to}",
	"hist.reason.added": "nowe w grupie",
	"hist.reason.automation_on": "włączono automatykę",
	"hist.reason.back_online": "urządzenie wróciło",
	"hist.reason.clear_override": "powrót do automatyki",
	"hist.reason.config_saved": "zapisano ustawienia",
	"hist.reason.dawn": "świt (+ 30 min)",
	"hist.reason.direct": "bezpośrednie polecenie",
	"hist.reason.early_off_time": "wcześniejsze wyłączenie",
	"hist.reason.echo_correction": "korekta po odpowiedzi urządzenia",
	"hist.reason.other": "inny powód",
	"hist.reason.pause_ended": "koniec pauzy",
	"hist.reason.plan": "harmonogram",
	"hist.reason.presence": "obecność",
	"hist.reason.reconcile": "dostosowanie do planu",
	"hist.reason.release": "zwolnienie",
	"hist.reason.restored": "przywrócono grupę",
	"hist.reason.retry": "ponowna próba",
	"hist.reason.retry_dropped": "przerwano ponowną próbę",
	"hist.reason.season_end": "koniec sezonu",
	"hist.reason.temporary": "polecenie tymczasowe",
	"hist.reason.temporary_ended": "koniec „Tymczasowo”",
	"hist.reason.temporary_restore": "stan sprzed „Tymczasowo”",
	"hist.release": "Zwolniono",
	"hist.skip.away": "nikogo w domu",
	"hist.skip.early_end": "podgrupa kończy wcześniej",
	"hist.skip.early_off_present": "wcześniej wył., bo ktoś jest w domu",
	"hist.skip.manual": "tryb ręczny",
	"hist.skip.missing": "brak urządzenia",
	"hist.skip.not_controlled": "grupa nie jest teraz sterowana",
	"hist.skip.not_today": "dziś brak okna czasowego",
	"hist.skip.on_schedule": "już zgodnie z planem",
	"hist.skip.other": "inny powód",
	"hist.skip.retry_obsolete": "ponowna próba nieaktualna",
	"hist.skip.schedule": "plan przewiduje coś innego",
	"hist.skip.send_obsolete": "nieaktualne przed wysłaniem",
	"hist.skip.temporary": "„Tymczasowo” ma pierwszeństwo",
	"hist.skip.window_excluded": "okno czasowe dziś nie obowiązuje",
	"hist.skipped": "Pominięto {what, select, on {włączenie} off {wyłączenie} other {polecenie}} – {reason}",
	"hist.temporary_dropped_offline": "Odrzucono polecenie tymczasowe, urządzenie było offline",
	"hist.temporary_ended": "Polecenie tymczasowe zakończone",
	"hist.unavailable": "Urządzenie nieosiągalne",
	"hist.waiting_stagger": "Czeka na swoją kolej w sekwencji",
	"history.all_groups": "Wszystkie grupy",
	"history.config_only": "Tylko zmiany konfiguracji",
	"history.empty": "Jeszcze nic nie zapisano.",
	"history.filter": "Filtr",
	"history.group": "Grupa",
	"history.only_deviations": "Tylko odstępstwa i problemy",
	"history.unknown_user": "nieznany",
	"legend.now": "teraz {time}",
	"legend.soll": "planowo wł.",
	"light_profile.add": "Dodaj oświetlenie…",
	"light_profile.add_point": "Dodaj punkt",
	"light_profile.both": "Kolor i jasność",
	"light_profile.brightness": "Tylko jasność",
	"light_profile.brightness_pct": "Jasność (%)",
	"light_profile.color_only": "Tylko kolor",
	"light_profile.controls": "Wartości do sterowania",
	"light_profile.fixed": "Wartość stała",
	"light_profile.help": "Bez profilu oświetlenia harmonogram jedynie włącza i wyłącza światła. Zmienia wyłącznie wybrane przez użytkownika wartości. Pojedynczy punkt ustawia stałą wartość. Kilka punktów tworzy stopniową zmianę z aktualizacjami co minutę.",
	"light_profile.none": "Tylko wł./wył.",
	"light_profile.point": "{percent}% okna czasowego",
	"light_profile.remove": "Usuń profil oświetlenia dla {name}",
	"light_profile.remove_point": "Usuń punkt: {point}",
	"light_profile.rgb": "Kolor",
	"light_profile.title": "Profile oświetlenia",
	"master.pause": "Wstrzymaj wszystko",
	"master.pause_text": "Dopóki wyłącznik główny jest wyłączony, nic nie przełącza się automatycznie. Bezpośrednie polecenia nadal działają. Grupy zachowują swoje ustawienia.",
	"master.paused": "wstrzymana",
	"master.resume": "Wznów",
	"master.resume_text": "Wszystkie sterowane grupy od razu wracają do działania zgodnie z planem.",
	"master.running": "działa",
	"master.title": "Automatyka (wszystkie grupy)",
	"names.none": "W tym zakresie nie ma nazw do usunięcia.",
	"names.reset_subgroup": "Resetuj nazwy tej podgrupy\xA0…",
	"names.scope": "Które nazwy?",
	"names.scope_group": "Cała grupa",
	"names.scope_main": "Tylko grupa główna (bez podgrup)",
	"names.scope_member": "Jedno urządzenie",
	"names.scope_subgroup": "Podgrupa {name}",
	"nav.groups": "Grupy",
	"nav.history": "Historia",
	"nav.overview": "Przegląd",
	"nav.search": "Szukaj",
	"notice.conflict": "{device} jest w dwóch aktywnych grupach.",
	"notice.count": "{n, plural, one {# komunikat} few {# komunikaty} many {# komunikatów} other {# komunikatu}}",
	"notice.failed": "Przełączenie {device} nie powiodło się po kilku próbach.",
	"notice.manual": "{device}: przełączone na urządzeniu lub poza Home Assistant.",
	"notice.manual_automation": "{device}: przełączone przez inną automatyzację.",
	"notice.missing": "{device} już nie istnieje w Home Assistant (grupa {group}).",
	"notice.more": "i jeszcze {n, plural, one {#} few {#} many {#} other {#}}",
	"notice.none": "Nic do zgłoszenia.",
	"notice.offline": "{device}: nieosiągalne – zostanie włączone po powrocie.",
	"notice.source": "Źródło obecności jest nieosiągalne ({device}).",
	"notice.title": "Komunikaty",
	"occasion.fasching": "Karnawał",
	"occasion.feier": "Impreza",
	"occasion.fruehling": "Wiosna",
	"occasion.ganzjaehrig": "Cały rok",
	"occasion.halloween": "Halloween",
	"occasion.herbst": "Jesień",
	"occasion.ostern": "Wielkanoc",
	"occasion.sommer": "Lato",
	"occasion.sonstiges": "Inne",
	"occasion.weihnachten": "Boże Narodzenie",
	"occasion.winter": "Zima",
	"overview.day_choice": "Wybierz dzień",
	"overview.device_note": "{device}: {note}",
	"overview.empty_text": "Utwórz grupę dla gniazdek i lampek dekoracyjnych, ustaw, kiedy mają świecić, a grupa zajmie się resztą.",
	"overview.empty_title": "Brak grup dekoracji",
	"overview.group_plan": "Harmonogram dla {name} na dzień {day}",
	"overview.hold": "{reason, select, master_off {Automatyka wszystkich grup wyłączona} paused_until {Automatyka wstrzymana do {until}} off_season {Poza sezonem} subgroup_paused {Automatyka podgrupy wyłączona} other {Automatyka wyłączona}}. Tutaj tylko włączanie i wyłączanie, bez godziny zakończenia.",
	"overview.master_off": "Automatyka jest wstrzymana: nic nie przełącza się automatycznie.",
	"overview.no_devices": "W tej grupie nie ma jeszcze urządzeń.",
	"overview.offline": "Urządzenie {device} jest offline.",
	"overview.only_noteworthy": "Tylko istotne",
	"overview.part_manual": "Przełączono ręcznie.",
	"overview.pick_day": "Wybierz datę",
	"overview.plan_loading": "Ładowanie harmonogramu…",
	"overview.plan_retry": "Nie udało się załadować harmonogramu – spróbuj ponownie",
	"overview.presence_effect": "Reguła obecności wpływa na włączanie i wyłączanie urządzeń w tym dniu.",
	"overview.presence_future": "Obecność może wpływać na przełączanie. Jej wpływ w tym dniu nie jest jeszcze znany.",
	"overview.presence_no_effect": "Jak dotąd nie odnotowano żadnego wpływu reguły obecności w tym dniu.",
	"overview.presence_off": "{time} · {device}: Polecenie wyłączenia wynikające z reguły obecności.",
	"overview.presence_on": "{time} · {device}: Polecenie włączenia wynikające z reguły obecności.",
	"overview.presence_skipped": "{time} · {device}: Pominięto zaplanowaną akcję z powodu reguły obecności.",
	"overview.sub_past": "{date} · co się działo",
	"overview.sub_plan": "{date} · tylko plan",
	"overview.sub_today": "{date} · dziś",
	"overview.temp_all": "Tymczasowo {state, select, on {włączone} other {wyłączone}}: automatyka pominięta do {until}.",
	"overview.temp_part": "{name} tymczasowo {state, select, on {wł.} other {wył.}}: automatyka pominięta do {until}.",
	"overview.temp_some": "Tymczasowo {state, select, on {włączone} other {wyłączone}} ({n, plural, one {# urządzenie} few {# urządzenia} many {# urządzeń} other {# urządzenia}}): automatyka pominięta dla {n, plural, one {niego} few {nich} many {nich} other {nich}} do {until}.",
	"overview.today": "Dziś",
	"overview.tomorrow": "Jutro",
	"overview.yesterday": "Wczoraj",
	"panel.admin_only": "Z Decor Scheduler mogą korzystać tylko administratorzy.",
	"panel.error": "Nie udało się wczytać danych.",
	"panel.menu": "Otwórz pasek boczny",
	"panel.retry": "Spróbuj ponownie",
	"panel.title": "Dekoracje",
	"pattern.and": "i",
	"pattern.between": "między",
	"pattern.fixed": "Stały",
	"pattern.interval": "Odstęp",
	"pattern.jitter": "Losowe przesunięcie czasu startu ±",
	"pattern.like_on": "jak przy wł.",
	"pattern.off_like_on": "Wyłączanie tak jak włączanie",
	"pattern.random": "Losowa kolejność",
	"pattern.random_interval": "Losowy",
	"pattern.reverse": "Przy wyłączaniu odwróć kolejność",
	"pattern.sequential": "Po kolei",
	"pattern.simultaneous": "Wszystkie naraz",
	"presence.absent_after": "Nieobecność, jeśli nic nie wykryto przez",
	"presence.add_helper": "Pomocnik",
	"presence.add_motion": "Czujnik ruchu / obecności",
	"presence.add_tracker": "Osoba / tracker",
	"presence.bedroom_hint": "Zwykłe czujniki ruchu nie widzą śpiących – w sypialniach użyj osoby z Home Assistant albo czujnika obecności mmWave.",
	"presence.change": "Wybierz encję: {name}",
	"presence.choose": "Wybierz\xA0…",
	"presence.early_off_at": "Godzina wcześniejszego wył.",
	"presence.early_off_when_present": "Wyłącz wcześniej, gdy ktoś jest w domu",
	"presence.early_off_when_present_hint": "Od wybranej godziny: ktoś w domu → wył.; nikogo w domu → zostaje wł. do normalnego końca.",
	"presence.kind_helper": "Pomocnik",
	"presence.kind_motion": "Czujnik ruchu / obecności",
	"presence.kind_tracker": "Osoba / tracker",
	"presence.more": "{n, plural, one {Jeszcze # wynik} few {Jeszcze # wyniki} many {Jeszcze # wyników} other {Jeszcze # wyniku}}: zawęź wyszukiwanie.",
	"presence.need_source": "Dodaj co najmniej jedno źródło, inaczej nie da się zapisać.",
	"presence.none": "Bez znaczenia",
	"presence.none_hint": "Liczy się tylko harmonogram.",
	"presence.none_summary": "Bez znaczenia",
	"presence.only_when_present": "Tylko gdy ktoś jest w domu",
	"presence.only_when_present_hint": "Nikogo w domu → wył.; ktoś wraca → znów wł.",
	"presence.present_when": "Liczy się jako obecność, gdy",
	"presence.remove_source_of": "Usuń źródło {name}",
	"presence.rule": "Reguła",
	"presence.search": "Szukaj po nazwie lub encji",
	"presence.sources": "Źródła (wystarczy jedno)",
	"presence.tracker_note": "Liczy się jako nieobecność po co najmniej 10\xA0min poza domem.",
	"presence.when_off": "stan to wył.",
	"presence.when_on": "stan to wł.",
	"reason.away": "Wył. – nikogo w domu (okno do {until})",
	"reason.early_end": "Wył. – podgrupa kończy wcześniej (do {until})",
	"reason.early_off_present": "Wył. – ktoś w domu po godzinie wcześniejszego wył. (okno do {until})",
	"reason.manual": "{state, select, on {Wł.} off {Wył.} other {–}} – {source, select, user {przełączone ręcznie (w Home Assistant)} automation {przełączone przez automatyzację (liczy się jako ręczne)} other {przełączone na urządzeniu lub poza Home Assistant}} od {since}, obowiązuje do {until}",
	"reason.missing": "Brak – {entity} już nie istnieje w Home Assistant",
	"reason.not_controlled.master_off": "Bez sterowania – wyłącznik główny jest wyłączony (automatyka wszystkich grup wstrzymana)",
	"reason.not_controlled.off_season": "Niesterowane – poza sezonem (następny start {until})",
	"reason.not_controlled.paused": "Niesterowane – automatyka grupy wstrzymana",
	"reason.not_controlled.paused_until": "Niesterowane – wstrzymane do {until}",
	"reason.not_controlled.subgroup_paused": "Niesterowane – automatyka podgrupy wstrzymana",
	"reason.not_today": "Wył. – dziś brak okna czasowego",
	"reason.on_schedule": "Wł. – okno czasowe do {until}",
	"reason.presence_unclear": "obecność niejasna – obowiązuje harmonogram",
	"reason.schedule": "Wył. – poza oknami czasowymi",
	"reason.temporary": "{state, select, on {Wł.} off {Wył.} other {–}} – tymczasowo do {until}",
	"reason.unknown": "Nieznany powód ({code})",
	"reason.window_excluded": "Wył. – podgrupa nie używa tego okna czasowego",
	"release.archive_mode": "Z urządzeniami czy bez",
	"release.do_archive": "Archiwizuj",
	"release.do_delete": "Usuń",
	"release.do_remove-member": "Usuń",
	"release.res_already_off": "już było wył.",
	"release.res_not_reached": "urządzenie nieosiągalne",
	"release.res_sent": "wył. potwierdzone",
	"release.result": "Wynik dla każdego urządzenia",
	"release.text_archive": "Grupa {name} przestaje przełączać i zwalnia swoje urządzenia.",
	"release.text_delete": "Grupa {name} zostanie trwale usunięta.",
	"release.text_remove-member": "Urządzenie {name} zostanie zwolnione z tej grupy.",
	"release.title_archive": "Archiwizuj {name}",
	"release.title_delete": "Usuń {name}",
	"release.title_remove-member": "Usuń {name}",
	"release.turn_off": "Wyłącz urządzenia teraz",
	"release.turn_off_hint": "Jedno polecenie do osiągalnych urządzeń; później nic nie będzie ponawiane.",
	"release.with_devices": "Z urządzeniami",
	"release.with_devices_hint": "Lista urządzeń i nazwy dekoracji zostają zapisane.",
	"release.without_devices": "Bez urządzeń",
	"release.without_devices_hint": "Zostają tylko ustawienia.",
	"replace.btn": "Wymień\xA0…",
	"replace.btn_of": "Wymień {name}",
	"replace.busy": "Już w aktywnej grupie – najpierw usuń je stamtąd.",
	"replace.do": "Wymień na to",
	"replace.hint": "Nowe urządzenie przejmuje nazwę dekoracji, podgrupę i pozycję. Nie może być w innej aktywnej grupie.",
	"replace.self": "Obecne urządzenie",
	"replace.title": "Wymień {name}",
	"search.active": "Aktywna grupa",
	"search.also_archive": "Także w archiwum: {group}",
	"search.archive": "Tylko w archiwum",
	"search.assign_text": "Do której grupy dodać {device}?",
	"search.blocked_by_groups": "Zablokowane: członek tej grupy HA jest w innej grupie.",
	"search.free": "Nieprzypisane",
	"search.hint": "Nazwy dekoracji, nazwy w Home Assistant, obszary – także dawne.",
	"search.none": "Nic nie znaleziono.",
	"search.only_archive": "Tylko w archiwum: {group}",
	"search.placeholder": "Szukaj urządzeń",
	"search.short": "Szukaj urządzenia",
	"search.title": "Znajdź urządzenie",
	"search.to_group": "Do grupy\xA0…",
	"season.devices_on": "Włączone: {n, plural, one {# urządzenie} few {# urządzenia} many {# urządzeń} other {# urządzenia}}",
	"season.end": "Zakończ sezon",
	"season.end_effect": "Wstrzymuje automatykę i usuwa nazwy dekoracji w wybranych grupach.",
	"season.end_title": "Zakończ sezon: {occasion}",
	"season.has_own_season": "Ma własny sezon i od {date} i tak sama przestaje działać; zakończenie wyłącza automatykę, więc w przyszłym roku nie ruszy sama.",
	"season.none": "Brak pasujących grup.",
	"season.paused_hold": "Wstrzymane grupy nadal rezerwują swoje urządzenia. Aby je zwolnić, zarchiwizuj grupę.",
	"season.start": "Rozpocznij sezon",
	"season.start_effect": "Ponownie włącza automatykę i dostosowuje stan urządzeń do planu. Potem wpisz nazwy dekoracji.",
	"season.start_title": "Rozpocznij sezon: {occasion}",
	"settings.changes": "{n, plural, one {# zmiana} few {# zmiany} many {# zmian} other {# zmiany}}",
	"settings.dawn": "Reguła świtu",
	"settings.dawn_hint": "Urządzenia włączone ręcznie poza wszystkimi oknami wyłączają się o wschodzie słońca + 30\xA0min.",
	"settings.docs": "Dokumentacja",
	"settings.echo": "Okno echa",
	"settings.echo_hint": "Przez ten czas po własnym poleceniu zgodna odpowiedź urządzenia liczy się jako potwierdzenie, a nie jako ręczne przełączenie. Zwiększ go, jeśli urządzenia reagują powoli.",
	"settings.group_removed": "usunięta grupa",
	"settings.history_days": "Historia (dni)",
	"settings.history_days_hint": "Tak długo przełączenia i zmiany pozostają w historii. Starsze wpisy są usuwane.",
	"settings.no_changes": "bez zmian",
	"settings.restore": "Przywróć ten stan",
	"settings.restore_affects": "Od razu przełączy: {devices}",
	"settings.restore_affects_none": "Żadne urządzenie nie przełączy się od razu.",
	"settings.restore_errors": "Nie można przywrócić tego stanu:",
	"settings.restore_removes": "Grupy, które zostaną usunięte:",
	"settings.restore_runtime": "Pauzy, tryb ręczny i polecenia tymczasowe nigdy nie są przywracane.",
	"settings.restore_skipped": "Pominięte (zarchiwizowane – przywróć z archiwum):",
	"settings.restore_stale": "Konfiguracja zmieniła się w międzyczasie – podgląd zaktualizowano.",
	"settings.restore_text": "Przywróć stan z {time}: {summary}",
	"settings.settle": "Czas uspokojenia po starcie",
	"settings.settle_hint": "Czas oczekiwania po ponownym uruchomieniu Home Assistant, aby wszystkie urządzenia mogły się zgłosić. Potem automatyka wraca do zgodności z planem.",
	"settings.state_off": "wył.",
	"settings.state_on": "wł.",
	"settings.title": "Ustawienia",
	"settings.tour": "Wprowadzenie i przewodnik",
	"settings.undo": "Cofnij zmiany",
	"settings.undo_empty": "Brak wcześniejszych stanów.",
	"status.away": "Wył. – nikogo w domu",
	"status.early_off": "Wcześniej wył. – ktoś w domu",
	"status.manual_off": "Ręcznie (wył.)",
	"status.manual_on": "Ręcznie (wł.)",
	"status.no_devices": "Brak urządzeń",
	"status.not_today": "Dziś brak okna",
	"status.off_schedule": "Wył.",
	"status.off_season": "Poza sezonem",
	"status.on_schedule": "Wł.",
	"status.partly_manual": "Częściowo ręcznie",
	"status.paused": "Wstrzymane",
	"status.problem": "Problem",
	"status.switching": "Przełącza",
	"status.temporary": "Tymczasowo",
	"template.all_night": "Cała noc",
	"template.apply": "Zastosuj szablon",
	"template.ask_text": "Okna zostaną zastąpione. Przestaną obowiązywać następujące ustawienia podgrup ({n, plural, one {#} few {#} many {#} other {#}}):",
	"template.ask_title": "Zastosować szablon {name}?",
	"template.ask_undo": "Do zapisania można to cofnąć.",
	"template.custom": "Własny",
	"template.early_before": "{n}\xA0min przed końcem grupy",
	"template.evening": "Wieczorem",
	"template.loss_early": "{subgroup}: wcześniejsze wył. w oknie {window} ({what})",
	"template.loss_excluded": "{subgroup}: okno {window} było odznaczone",
	"template.morning_evening": "Rano i wieczorem",
	"timed.custom": "Inne\xA0…",
	"timed.date": "Data",
	"timed.do_temporary": "Ustaw",
	"timed.ends_at": "Koniec: {when}",
	"timed.for": "Przez",
	"timed.off": "Wył.",
	"timed.on": "Wł.",
	"timed.problem_duration_invalid": "Wybierz czas trwania.",
	"timed.problem_too_far": "To zbyt daleko w przyszłości.",
	"timed.problem_until_in_past": "Ten moment już minął.",
	"timed.problem_until_missing": "Wybierz datę i godzinę.",
	"timed.state": "Stan",
	"timed.temporary_btn": "Tymczasowo wł./wył.\xA0…",
	"timed.temporary_note": "Potem znów obowiązuje plan (albo poprzedni stan, jeśli grupa nie jest sterowana). Ręczne przełączenie na urządzeniu kończy to dla tego urządzenia.",
	"timed.temporary_title": "Tymczasowo: {name}",
	"timed.time": "Godzina",
	"timed.until": "Albo do określonego momentu",
	"timed.until_pick": "Do daty i godziny",
	"toast.added": "Dodano urządzenie",
	"toast.archived": "Zarchiwizowano grupę",
	"toast.cleared": "Powrót do automatyki",
	"toast.created": "Utworzono grupę",
	"toast.deleted": "Usunięto grupę",
	"toast.device_added_draft": "Dodano – zapisz, aby zastosować",
	"toast.duplicated": "Zduplikowano grupę",
	"toast.master_off": "Wstrzymano automatykę",
	"toast.master_on": "Wznowiono automatykę",
	"toast.moved": "Przeniesiono urządzenie",
	"toast.names_reset": "Usunięto nazwy dekoracji",
	"toast.removed": "Usunięto urządzenie",
	"toast.replaced": "Wymieniono urządzenie",
	"toast.restored": "Przywrócono grupę",
	"toast.restored_config": "Przywrócono stan",
	"toast.saved": "Zapisano",
	"toast.season_ended": "Zakończono sezon",
	"toast.season_started": "Rozpoczęto sezon",
	"toast.switched_off": "Wyłączono",
	"toast.switched_on": "Włączono",
	"toast.template_applied": "Zastosowano szablon – okna zostały zastąpione.",
	"toast.template_saved": "Zapisano szablon",
	"toast.temporary": "Ustawiono polecenie tymczasowe",
	"tour.choose": "Pokazać, jak to działa?",
	"tour.demo_banner": "Tryb demo – nic nie jest zapisywane ani przełączane",
	"tour.demo_note": "Tryb demo: nic nie zostało zmienione.",
	"tour.done": "Gotowe",
	"tour.end": "Zakończ",
	"tour.idea1": "Dekoracje przychodzą i odchodzą, ustawienia zostają.",
	"tour.idea1_title": "Dekoracje się zmieniają",
	"tour.idea2": "Ty decydujesz, kiedy która dekoracja świeci – grupa zajmie się resztą, także po restarcie czy awarii sieci radiowej.",
	"tour.idea2_title": "Ty decydujesz, kiedy",
	"tour.idea3": "Jeśli coś nie świeci, zaraz obok widać dlaczego.",
	"tour.idea3_title": "Zawsze jest powód",
	"tour.later": "Później",
	"tour.long": "Szczegółowy przewodnik (14 kroków)",
	"tour.s_archive": "Zarchiwizowane grupy niczego nie przełączają i zwalniają przypisane im urządzenia.",
	"tour.s_archive_title": "Archiwum",
	"tour.s_automation": "Wyłączenie jej wstrzymuje grupę. Bezpośrednie polecenia nadal działają.",
	"tour.s_automation_title": "Automatyka grupy",
	"tour.s_dashboard": "Pozostałym domownikom wystarczy zwykły panel z przełącznikami grup i statusem – bez uprawnień administratora.",
	"tour.s_dashboard_title": "Panele",
	"tour.s_editor": "W sekcji „Kiedy” ustaw stały kolor i jasność lub stopniową zmianę dla każdego źródła światła w danym oknie czasowym.",
	"tour.s_editor_title": "Edytor grupy",
	"tour.s_groups": "Tutaj włączasz lub wyłączasz automatykę każdej grupy. Dotknij nazwy, aby edytować grupę.",
	"tour.s_groups_title": "Grupy",
	"tour.s_help": "Tym przyciskiem w każdej chwili ponownie otworzysz wprowadzenie.",
	"tour.s_help_title": "Pomoc",
	"tour.s_history": "Wszystko, co postanowiły grupy, także pominięte przełączenia.",
	"tour.s_history_title": "Historia",
	"tour.s_manual": "Po ręcznym przełączeniu urządzenie zachowuje ten stan do swojego następnego zaplanowanego przełączenia.",
	"tour.s_manual_title": "Tryb ręczny",
	"tour.s_names": "Nadaj każdemu gniazdku tymczasową nazwę, np. „Gwiazdy w oknie”. W edytorze można je zresetować dla grupy.",
	"tour.s_names_title": "Nazwy dekoracji",
	"tour.s_overview": "Wyświetl jeden harmonogram dla każdej grupy oraz najważniejsze powiadomienia.",
	"tour.s_overview_title": "Przegląd",
	"tour.s_search": "Znajdź urządzenie i zobacz, gdzie należy.",
	"tour.s_search_title": "Szukaj",
	"tour.s_season": "Po świętach zakończ sezon: automatyka zostanie wstrzymana, a nazwy dekoracji usunięte. W przyszłym roku rozpocznij go znowu.",
	"tour.s_season_title": "Koniec i start sezonu",
	"tour.s_statusline": "Powiadomienia informują na przykład, które urządzenia są niedostępne.",
	"tour.s_statusline_title": "Wiersz statusu",
	"tour.s_temporary": "Ten przełącznik włącza lub wyłącza grupę na pewien czas albo do wskazanej godziny. Potem znów obowiązuje plan. Gdy automatyka jest wyłączona, tylko włącza i wyłącza.",
	"tour.s_temporary_title": "Tymczasowo wł. lub wył.",
	"tour.s_timebar": "Pasek pokazuje, kiedy grupa ma być włączona.",
	"tour.s_timebar_title": "Pasek 24-godzinny",
	"tour.short": "Krótki przewodnik (5 kroków)",
	"tour.step": "Krok {n} z {total}",
	"tour.title": "Wprowadzenie",
	"winskip.other": "inny powód",
	"winskip.out_of_season": "poza sezonem",
	"winskip.sun_event_missing": "w tym dniu nie występuje wymagane zdarzenie słoneczne",
	"winskip.weekday": "nie w ten dzień tygodnia",
	"winskip.window_empty": "koniec nie jest po początku",
	"winskip.window_invalid": "granice są sprzeczne",
	"winskip.window_too_long": "okno byłoby dłuższe niż 24 godziny"
}, Di = /* @__PURE__ */ t({ default: () => Oi }), Oi = {
	"archive.auto_on": "Ativar o modo automático imediatamente",
	"archive.blocked_note": "Resolva primeiro {n, plural, one {# conflito} many {# conflitos} other {# conflitos}}.",
	"archive.conflict_in": "{device} está em {group}",
	"archive.conflict_via": "(via {device})",
	"archive.conflicts_title": "Bloqueado: {n, plural, one {# dispositivo já está em um grupo ativo} many {# dispositivos já estão em grupos ativos} other {# dispositivos já estão em grupos ativos}}",
	"archive.devices": "{n, plural, one {# dispositivo} many {# dispositivos} other {# dispositivos}}",
	"archive.empty": "O arquivo está vazio.",
	"archive.keep": "Manter",
	"archive.missing_title": "{n, plural, one {# dispositivo não existe mais no Home Assistant} many {# dispositivos não existem mais no Home Assistant} other {# dispositivos não existem mais no Home Assistant}}",
	"archive.move_here": "Mover para cá",
	"archive.move_marked": "Será movido para cá ao restaurar (removido de lá sem desligar).",
	"archive.preview_none": "Nada é acionado imediatamente.",
	"archive.preview_off": "Nada é acionado – o modo automático fica desativado até você ativá-lo.",
	"archive.preview_title": "Acionados imediatamente:",
	"archive.remove": "Remover",
	"archive.remove_there": "Remover de lá",
	"archive.restore": "Restaurar",
	"archive.restore_note": "Pausas antigas, operação manual e comandos temporários nunca são reativados.",
	"archive.restore_title": "Restaurar {name}",
	"archive.since": "desde {date}",
	"archive.title": "Arquivo ({n})",
	"archive.will_keep": "Fica no grupo e aparece como ausente.",
	"archive.will_remove": "Será removido após a restauração.",
	"archive.will_replace": "Será substituído por {name} após a restauração.",
	"chain.controlled": "Grupo está sob controle (interruptor, modo automático, pausa, temporada)",
	"chain.early_end": "Fim antecipado do subgrupo não atingido",
	"chain.exists": "Dispositivo existe no Home Assistant",
	"chain.manual": "Sem operação manual",
	"chain.on": "Caso contrário, ligado",
	"chain.presence": "A presença permite",
	"chain.temporary": "Sem comando temporário",
	"chain.window": "Dentro de uma faixa de horário",
	"check.duplicate_id": "Um ID está sendo usado mais de uma vez.",
	"check.early_end_later_than_group": "Um subgrupo não pode terminar depois do grupo.",
	"check.early_off_never_effective": "“Desligar antes” nunca cai dentro de uma faixa de horário e, por isso, nunca se aplica.",
	"check.early_off_without_time": "“Desligar antes quando houver alguém em casa” precisa de um horário.",
	"check.end_before_start": "A temporada termina antes de começar.",
	"check.group_archived": "O grupo está arquivado.",
	"check.invalid": "Configuração inválida.",
	"check.invalid_anchor": "A data de referência da temporada é inválida.",
	"check.invalid_day": "Esse mês não tem esse dia (temporada).",
	"check.invalid_entity": "Somente interruptores e luzes podem ser dispositivos de decoração.",
	"check.invalid_id": "ID de grupo inválido.",
	"check.invalid_interval": "O intervalo entre os acionamentos é inválido (ao ligar e ao desligar).",
	"check.invalid_month": "O mês da temporada é inválido.",
	"check.invalid_time": "Informe os horários sem fuso horário.",
	"check.invalid_weekdays": "Escolha pelo menos um dia da semana.",
	"check.light_profile_needs_light": "Os perfis de iluminação estão disponíveis apenas para luminárias.",
	"check.light_profile_unknown_member": "O perfil de iluminação se refere a um dispositivo desconhecido.",
	"check.longer_than_a_year": "A temporada dura mais de um ano.",
	"check.member_conflict": "Um dispositivo já está em outro grupo ativo.",
	"check.negative_jitter": "O desvio aleatório não pode ser negativo.",
	"check.not_before_after_not_after": "“Não antes de” é depois de “Não depois de”.",
	"check.offset_too_large": "O deslocamento de dias na temporada é grande demais.",
	"check.other": "Configuração inválida.",
	"check.out_of_range": "Um valor numérico está fora do intervalo permitido.",
	"check.own_entity": "Os interruptores do próprio Decor Scheduler não podem ser dispositivos de decoração.",
	"check.presence_without_source": "A regra de presença precisa de uma fonte.",
	"check.schema": "Entrada inválida.",
	"check.stale_revision": "A configuração foi alterada nesse meio-tempo. Recarregue.",
	"check.unknown_subgroup": "Um dispositivo se refere a um subgrupo que não existe.",
	"check.unknown_window": "Um subgrupo se refere a uma faixa de horário que não existe.",
	"check.window_never_valid": "Esta faixa de horário é ignorada todos os dias (o fim nunca é depois do início).",
	"common.back": "Voltar",
	"common.cancel": "Cancelar",
	"common.close": "Fechar",
	"common.loading": "Carregando\xA0…",
	"common.minus1": "1 a menos",
	"common.minus30s": "30 segundos a menos",
	"common.minus5": "5 minutos a menos",
	"common.next": "Próximo",
	"common.plus1": "1 a mais",
	"common.plus30s": "30 segundos a mais",
	"common.plus5": "5 minutos a mais",
	"common.undo": "Desfazer",
	"create.do": "Criar grupo",
	"create.template": "Modelo",
	"date.advent_1": "1º domingo do Advento",
	"date.day": "Dia",
	"date.days": "dias",
	"date.easter_sunday": "Domingo de Páscoa",
	"date.fixed": "Data fixa",
	"date.month": "Mês",
	"device.actions": "Ações",
	"device.chain": "Cadeia de decisão agora",
	"device.clear": "Voltar ao modo automático",
	"device.control": "Controle: {value}",
	"device.controlled": "o grupo está sob controle",
	"device.events": "Eventos: {date}",
	"device.in_archive": "Só no arquivo: {group}",
	"device.missing_hint": "Este dispositivo não existe mais no Home Assistant. Substitua-o por um novo (nome, subgrupo e posição são mantidos) ou remova-o.",
	"device.no_events": "Nenhum evento neste dia.",
	"device.open": "Abrir detalhes de {name}",
	"device.remove": "Remover do grupo",
	"device.turn_off": "Desligar agora",
	"device.turn_on": "Ligar agora",
	"device.unassigned": "Este dispositivo não está em nenhum grupo ativo.",
	"device.week": "Últimos 7 dias",
	"discard.leave": "Descartar",
	"discard.stay": "Continuar editando",
	"discard.text": "Suas alterações neste grupo ainda não foram salvas.",
	"discard.title": "Descartar alterações?",
	"edge.clock": "Horário",
	"edge.not_after": "Não depois de",
	"edge.not_before": "Não antes de",
	"edge.sunrise": "Nascer do sol",
	"edge.sunset": "Pôr do sol",
	"edge.time": "Horário fixo",
	"editor.add": "Adicionar",
	"editor.add_devices": "Dispositivos",
	"editor.add_subgroup": "Subgrupo",
	"editor.add_window": "Faixa de horário",
	"editor.advanced": "Mostrar configurações avançadas",
	"editor.already_here": "já está aqui",
	"editor.as_text": "Mostrar como texto",
	"editor.clear_all": "Todos de volta ao modo automático",
	"editor.computed": "= {start}–{end} hoje",
	"editor.decor_name": "Nome de decoração",
	"editor.device_missing": "não existe no Home Assistant",
	"editor.devices": "Dispositivos ({n})",
	"editor.devices_n": "{n, plural, one {# dispositivo} many {# dispositivos} other {# dispositivos}}",
	"editor.discard": "Descartar",
	"editor.early_at": "Em um horário ou pelo sol",
	"editor.early_before_end": "Minutos antes do fim do grupo",
	"editor.early_end": "Termina antes",
	"editor.early_none": "Não",
	"editor.end": "Fim",
	"editor.end_next_day": "Termina no dia seguinte",
	"editor.errors": "{n, plural, one {# problema} many {# problemas} other {# problemas}} – ainda não é possível salvar",
	"editor.help_devices": "As tomadas e luzes deste grupo. Nome de decoração = nome temporário para esta temporada (o nome no Home Assistant continua). Um dispositivo só pode estar em um grupo ativo – “Mover para cá” o transfere para este grupo. “Substituir” troca uma tomada com defeito e mantém nome, subgrupo e posição.",
	"editor.help_how": "Como os dispositivos são acionados no início e no fim de uma faixa: todos juntos, um após o outro ou em ordem aleatória com pausas. Útil em redes sem fio fracas.",
	"editor.help_of": "Ajuda: {name}",
	"editor.help_presence": "A presença é opcional: só quando houver alguém em casa, ou terminar antes quando houver alguém em casa. Sem dados de presença, vale apenas a programação.",
	"editor.help_preview": "O que o grupo vai fazer hoje, amanhã ou nos próximos 7 dias com as configurações atuais (inclusive as não salvas).",
	"editor.help_subgroups": "Partes do grupo com regras próprias: desmarcar faixas, terminar antes, presença própria. Atribua os dispositivos acima, em “Dispositivos”. A programação nunca liga um subgrupo fora das faixas do grupo.",
	"editor.help_when": "Faixas de horário em que a decoração fica ligada: horário fixo ou nascer/pôr do sol ± minutos, opcionalmente só em alguns dias da semana. Modelos substituem todas as faixas. A temporada limita o grupo inteiro a um período do ano, todo ano.",
	"editor.how": "Como",
	"editor.impact": "Ao salvar, {n, plural, one {# dispositivo é ajustado imediatamente ao plano} many {# dispositivos são ajustados imediatamente ao plano} other {# dispositivos são ajustados imediatamente ao plano}}",
	"editor.main_part": "Grupo principal",
	"editor.move_down": "Mover para baixo",
	"editor.move_here": "Mover para cá",
	"editor.move_up": "Mover para cima",
	"editor.name": "Nome",
	"editor.names_reset": "Redefinir nomes de decoração\xA0…",
	"editor.names_reset_do": "Excluir nomes",
	"editor.names_reset_text": "{n, plural, one {# nome será excluído} many {# nomes serão excluídos} other {# nomes serão excluídos}}. Nada é acionado.",
	"editor.no_devices": "Ainda sem dispositivos",
	"editor.not_found": "Este grupo não existe.",
	"editor.occasion": "Ocasião",
	"editor.off": "Desligado",
	"editor.on": "Ligado",
	"editor.presence": "Presença",
	"editor.presence_inherit": "Igual ao grupo",
	"editor.presence_none": "Nenhuma",
	"editor.presence_own": "Própria",
	"editor.preview": "Prévia do dia",
	"editor.preview_day_none": "Nada planejado.",
	"editor.preview_none": "Nada planejado para hoje",
	"editor.preview_sticky": "Hoje: liga {on} · desliga {off}",
	"editor.preview_today": "Hoje",
	"editor.preview_tomorrow": "Amanhã",
	"editor.preview_week": "7 dias",
	"editor.pv_off": "Desligar: {what}",
	"editor.pv_on": "Ligar: {what}",
	"editor.reload": "Recarregar",
	"editor.remote_changed": "Este grupo foi alterado em outro lugar. Suas edições ainda não foram salvas.",
	"editor.remove_device": "Remover {name}",
	"editor.remove_subgroup_of": "Remover o subgrupo {name}",
	"editor.remove_window": "Remover faixa",
	"editor.save": "Salvar",
	"editor.save_bar": "Salvar",
	"editor.season": "Só em um período do ano",
	"editor.season_from": "De (inclusive)",
	"editor.season_hint": "Repete-se automaticamente todo ano.",
	"editor.season_on": "temporada",
	"editor.season_suggest": "Usar a sugestão para esta ocasião",
	"editor.season_title": "Período do ano",
	"editor.season_to": "Até (inclusive)",
	"editor.start": "Início",
	"editor.sub_assign": "Atribuir dispositivos",
	"editor.sub_assign_hint": "Ainda não há dispositivos. Atribua-os acima, em “Dispositivos”: escolha o subgrupo de cada dispositivo.",
	"editor.sub_auto_hint": "Desativado: o modo automático não aciona mais nenhum dispositivo deste subgrupo, nem mesmo nos horários do grupo principal. Ligar e desligar manualmente continua funcionando.",
	"editor.sub_auto_now": "Vale na hora, sem salvar.",
	"editor.sub_auto_on": "Ligar e desligar os dispositivos automaticamente",
	"editor.sub_auto_unsaved": "Disponível assim que o subgrupo for salvo.",
	"editor.sub_general": "Nome e dispositivos",
	"editor.sub_no_rules": "sem regras próprias",
	"editor.sub_rules_hint": "Desativado: as regras próprias deste subgrupo (faixas, término antecipado, presença) são ignoradas e os dispositivos funcionam exatamente como o grupo principal. As regras continuam salvas.",
	"editor.sub_rules_ignored": "Regras ignoradas",
	"editor.sub_rules_on": "Aplicar regras próprias",
	"editor.sub_without": "sem {windows}",
	"editor.subgroup": "Subgrupo",
	"editor.subgroup_name": "Nome do subgrupo",
	"editor.subgroup_presence": "Presença do subgrupo",
	"editor.subgroup_unnamed": "Subgrupo",
	"editor.subgroup_windows": "Faixas usadas por este subgrupo",
	"editor.subgroups": "Subgrupos ({n})",
	"editor.subgroups_empty_short": "Nenhum – tudo é acionado junto",
	"editor.subgroups_explain": "Subgrupos são acionados com o grupo e só podem restringir – por exemplo, terminar antes ou ter presença própria.",
	"editor.templates": "Modelos",
	"editor.unnamed": "Grupo sem nome",
	"editor.unsaved": "Alterações não salvas",
	"editor.weekdays": "Dias da semana",
	"editor.when": "Quando",
	"editor.when_none": "Ainda sem faixa de horário",
	"editor.window_name": "Nome da faixa",
	"editor.window_skipped": "Faixa ignorada hoje ({reason})",
	"editor.window_unnamed": "Faixa",
	"error.device_conflict": "Um dispositivo já está em outro grupo ativo.",
	"error.duration_or_until": "Informe apenas uma opção: duração ou horário de término.",
	"error.entity_required": "Escolha um dispositivo.",
	"error.error": "Algo deu errado.",
	"error.group_archived": "Um grupo arquivado não pode ser editado. Restaure-o primeiro.",
	"error.group_or_config": "Erro interno: grupo ou rascunho ausente.",
	"error.invalid_config": "As configurações são inválidas.",
	"error.invalid_group": "O grupo é inválido.",
	"error.no_dawn": "Hoje não há amanhecer (o sol não nasce).",
	"error.not_loaded": "O Decor Scheduler não está carregado.",
	"error.revision_required": "Erro interno: estado ausente. Recarregue.",
	"error.same_group": "O dispositivo já está neste grupo.",
	"error.stale_revision": "Houve uma alteração nesse meio-tempo. Recarregue e tente novamente.",
	"error.unauthorized": "Somente administradores podem fazer isso.",
	"error.unknown_group": "Este grupo não existe mais. Recarregue.",
	"error.unknown_history": "Este estado salvo não existe mais.",
	"error.unknown_member": "Este dispositivo não faz mais parte do grupo. Recarregue.",
	"error.unknown_subgroup": "Este subgrupo não existe mais. Recarregue.",
	"error.unknown_template": "Este modelo não existe mais.",
	"error.until_in_past": "O horário já passou.",
	"exec.failed": "falhou",
	"exec.pending": "aguardando confirmação",
	"exec.unavailable": "inacessível",
	"group.archive": "Arquivar",
	"group.automation": "Modo automático",
	"group.automation_of": "Modo automático de {name}",
	"group.automation_off": "desativado",
	"group.automation_on": "ativo",
	"group.automation_paused": "pausado",
	"group.by_hand": "ligar ou desligar manualmente",
	"group.copy_name": "{name} (cópia)",
	"group.count_on": "{on} de {total} ligados",
	"group.delete": "Excluir",
	"group.duplicate": "Duplicar",
	"group.manual_of": "Ligar ou desligar manualmente {name}",
	"group.more": "Mais ações para {name}",
	"group.next": "Próximo acionamento: {when}",
	"group.next_none": "Nenhum acionamento planejado",
	"group.now": "{state, select, on {Ligado agora} other {Desligado agora}}",
	"group.open": "Abrir grupo {name}",
	"group.save_template": "Salvar como modelo",
	"group.unreachable": "Inacessíveis: {n}",
	"groups.count": "{n, plural, one {# grupo} many {# grupos} other {# grupos}}",
	"groups.new": "Grupo",
	"groups.subtitle": "{groups, plural, one {# grupo ativo} many {# grupos ativos} other {# grupos ativos}} · {occasions, plural, one {# ocasião} many {# ocasiões} other {# ocasiões}}",
	"hist.action.baseline": "estado inicial",
	"hist.action.config_apply": "configuração aplicada",
	"hist.action.entity_renamed": "dispositivo renomeado no Home Assistant",
	"hist.action.group_archive": "grupo arquivado",
	"hist.action.group_create": "grupo criado",
	"hist.action.group_delete": "grupo excluído",
	"hist.action.group_duplicate": "grupo duplicado",
	"hist.action.group_restore": "grupo restaurado",
	"hist.action.group_update": "grupo editado",
	"hist.action.member_add": "dispositivo adicionado",
	"hist.action.member_move": "dispositivo movido",
	"hist.action.member_remove": "dispositivo removido",
	"hist.action.member_reorder": "ordem alterada",
	"hist.action.member_replace": "dispositivo substituído",
	"hist.action.member_set": "dispositivo editado",
	"hist.action.names_reset": "nomes de decoração redefinidos",
	"hist.action.other": "alteração",
	"hist.action.restore": "estado anterior restaurado",
	"hist.action.season_end": "temporada encerrada",
	"hist.action.season_start": "temporada iniciada",
	"hist.action.settings": "configurações alteradas",
	"hist.back_online": "Dispositivo acessível de novo",
	"hist.command": "{state, select, on {Ligado} off {Desligado} other {Acionado}} ({reason})",
	"hist.config": "Configuração alterada: {action}",
	"hist.debounce": "Dispositivo informa {state, select, on {ligado} off {desligado} other {uma mudança}} – aguardando um pouco para ver se permanece",
	"hist.external_ignored": "Acionamento externo ignorado, o grupo não está sob controle ({source, select, user {usuário} automation {automação} other {no dispositivo ou fora do HA}})",
	"hist.failed": "Falha ao {state, select, on {ligar} off {desligar} other {acionar}}",
	"hist.ha_start": "Home Assistant iniciado",
	"hist.ha_stop": "Home Assistant parado",
	"hist.history_gap_offline": "O Home Assistant estava desligado – os acionamentos perdidos são recuperados",
	"hist.history_gap_unknown": "O Home Assistant parou inesperadamente – tempo parado desconhecido, os acionamentos perdidos são recuperados",
	"hist.manual_detected": "{state, select, on {Ligado} off {Desligado} other {Acionado}} externamente ({source, select, user {por um usuário} automation {por uma automação} other {no dispositivo ou fora do Home Assistant}}) – operação manual",
	"hist.member_conflict": "Dispositivo em dois grupos",
	"hist.not_reached": "Dispositivo inacessível ({reason})",
	"hist.offline": "Inacessível ao {state, select, on {ligar} off {desligar} other {acionar}} ({reason})",
	"hist.ov.absence_began": "não há mais ninguém em casa",
	"hist.ov.dawn": "amanhecer (+30 min)",
	"hist.ov.early_off_time": "desligamento antecipado",
	"hist.ov.max_48h": "após 48 horas",
	"hist.ov.switch_point": "próximo ponto de acionamento",
	"hist.override_dropped": "Operação manual descartada, o grupo não está sob controle",
	"hist.override_ended": "Operação manual encerrada ({reason})",
	"hist.override_ended_plain": "Operação manual encerrada",
	"hist.override_expired_offline": "A operação manual terminou enquanto o dispositivo estava offline",
	"hist.pause_ended": "Pausa encerrada",
	"hist.presence.absent": "ninguém em casa",
	"hist.presence.present": "alguém em casa",
	"hist.presence.unknown": "sem dados",
	"hist.presence_changed": "Presença: {from} → {to}",
	"hist.reason.added": "novo no grupo",
	"hist.reason.automation_on": "modo automático ativado",
	"hist.reason.back_online": "dispositivo acessível de novo",
	"hist.reason.clear_override": "volta ao modo automático",
	"hist.reason.config_saved": "configurações salvas",
	"hist.reason.dawn": "amanhecer (+30 min)",
	"hist.reason.direct": "comando direto",
	"hist.reason.early_off_time": "desligamento antecipado",
	"hist.reason.echo_correction": "correção após retorno do dispositivo",
	"hist.reason.other": "outro motivo",
	"hist.reason.pause_ended": "pausa encerrada",
	"hist.reason.plan": "programação",
	"hist.reason.presence": "presença",
	"hist.reason.reconcile": "ajuste ao plano",
	"hist.reason.release": "liberação",
	"hist.reason.restored": "grupo restaurado",
	"hist.reason.retry": "nova tentativa",
	"hist.reason.retry_dropped": "nova tentativa cancelada",
	"hist.reason.season_end": "temporada encerrada",
	"hist.reason.temporary": "comando temporário",
	"hist.reason.temporary_ended": "“Temporário” encerrado",
	"hist.reason.temporary_restore": "estado antes de “Temporário”",
	"hist.release": "Liberado",
	"hist.skip.away": "ninguém em casa",
	"hist.skip.early_end": "subgrupo termina antes",
	"hist.skip.early_off_present": "desligado antes porque há alguém em casa",
	"hist.skip.manual": "modo manual",
	"hist.skip.missing": "dispositivo ausente",
	"hist.skip.not_controlled": "o grupo não está sob controle",
	"hist.skip.not_today": "nenhuma faixa de horário hoje",
	"hist.skip.on_schedule": "já conforme a programação",
	"hist.skip.other": "outro motivo",
	"hist.skip.retry_obsolete": "nova tentativa desatualizada",
	"hist.skip.schedule": "a programação diz o contrário",
	"hist.skip.send_obsolete": "desatualizado antes do envio",
	"hist.skip.temporary": "“Temporário” tem prioridade",
	"hist.skip.window_excluded": "a faixa de horário não se aplica hoje",
	"hist.skipped": "{what, select, on {Ligar} off {Desligar} other {Comando}} ignorado – {reason}",
	"hist.temporary_dropped_offline": "Comando temporário descartado enquanto o dispositivo estava offline",
	"hist.temporary_ended": "Comando temporário encerrado",
	"hist.unavailable": "Dispositivo inacessível",
	"hist.waiting_stagger": "Aguardando a vez na sequência",
	"history.all_groups": "Todos os grupos",
	"history.config_only": "Só alterações de configuração",
	"history.empty": "Nada registrado ainda.",
	"history.filter": "Filtro",
	"history.group": "Grupo",
	"history.only_deviations": "Só desvios e problemas",
	"history.unknown_user": "desconhecido",
	"legend.now": "agora {time}",
	"legend.soll": "ligado planejado",
	"light_profile.add": "Adicionar luz…",
	"light_profile.add_point": "Adicionar ponto",
	"light_profile.both": "Cor e brilho",
	"light_profile.brightness": "Apenas brilho",
	"light_profile.brightness_pct": "Brilho (%)",
	"light_profile.color_only": "Apenas cor",
	"light_profile.controls": "Valores a serem controlados",
	"light_profile.fixed": "Valor fixo",
	"light_profile.help": "Sem um perfil de iluminação, o programador apenas liga e desliga as luzes. Ele altera apenas os valores que você selecionar. Um ponto define um valor fixo. Vários pontos criam uma mudança gradual com atualizações a cada minuto.",
	"light_profile.none": "Apenas ligar/desligar",
	"light_profile.point": "{percent}% da faixa de horário",
	"light_profile.remove": "Remover perfil de iluminação para {name}",
	"light_profile.remove_point": "Remover ponto: {point}",
	"light_profile.rgb": "Cor",
	"light_profile.title": "Perfis de iluminação",
	"master.pause": "Pausar tudo",
	"master.pause_text": "Enquanto o interruptor geral estiver desligado, nada é acionado automaticamente. Comandos diretos continuam funcionando. Os grupos mantêm suas configurações.",
	"master.paused": "pausado",
	"master.resume": "Retomar",
	"master.resume_text": "Todos os grupos sob controle são ajustados imediatamente ao plano.",
	"master.running": "em execução",
	"master.title": "Modo automático (todos os grupos)",
	"names.none": "Nenhum nome para excluir neste escopo.",
	"names.reset_subgroup": "Redefinir nomes deste subgrupo\xA0…",
	"names.scope": "Quais nomes?",
	"names.scope_group": "Grupo inteiro",
	"names.scope_main": "Só o grupo principal (sem subgrupos)",
	"names.scope_member": "Um único dispositivo",
	"names.scope_subgroup": "Subgrupo {name}",
	"nav.groups": "Grupos",
	"nav.history": "Histórico",
	"nav.overview": "Visão geral",
	"nav.search": "Pesquisar",
	"notice.conflict": "{device} está em dois grupos ativos.",
	"notice.count": "{n, plural, one {# aviso} many {# avisos} other {# avisos}}",
	"notice.failed": "Falha ao acionar {device} após várias tentativas.",
	"notice.manual": "{device} foi acionado no dispositivo ou fora do Home Assistant.",
	"notice.manual_automation": "{device} foi acionado por outra automação.",
	"notice.missing": "{device} não existe mais no Home Assistant (grupo {group}).",
	"notice.more": "{n, plural, one {+# outro} many {+# outros} other {+# outros}}",
	"notice.none": "Nada a relatar.",
	"notice.offline": "{device} está inacessível – será ligado quando voltar.",
	"notice.source": "Uma fonte de presença está inacessível ({device}).",
	"notice.title": "Avisos",
	"occasion.fasching": "Carnaval",
	"occasion.feier": "Festa",
	"occasion.fruehling": "Primavera",
	"occasion.ganzjaehrig": "O ano todo",
	"occasion.halloween": "Halloween",
	"occasion.herbst": "Outono",
	"occasion.ostern": "Páscoa",
	"occasion.sommer": "Verão",
	"occasion.sonstiges": "Outros",
	"occasion.weihnachten": "Natal",
	"occasion.winter": "Inverno",
	"overview.day_choice": "Escolher dia",
	"overview.device_note": "{device}: {note}",
	"overview.empty_text": "Crie um grupo para suas tomadas e luminárias de decoração, defina quando elas acendem e o grupo faz o resto.",
	"overview.empty_title": "Ainda não há grupo de decoração",
	"overview.group_plan": "Programação para {name} em {day}",
	"overview.hold": "{reason, select, master_off {Modo automático de todos os grupos desativado} paused_until {Modo automático pausado até {until}} off_season {Fora da temporada} subgroup_paused {Modo automático do subgrupo desativado} other {Modo automático desativado}}. Aqui só é possível ligar ou desligar, sem horário de término.",
	"overview.master_off": "O modo automático está pausado: nada é acionado automaticamente.",
	"overview.no_devices": "Ainda não há dispositivos neste grupo.",
	"overview.offline": "{device} está offline.",
	"overview.only_noteworthy": "Só o que merece atenção",
	"overview.part_manual": "Alterado manualmente.",
	"overview.pick_day": "Escolha uma data",
	"overview.plan_loading": "Carregando programação…",
	"overview.plan_retry": "Não foi possível carregar a programação – tente novamente",
	"overview.presence_effect": "A regra de presença afeta o acionamento dos dispositivos nesse dia.",
	"overview.presence_future": "A presença pode mudar quando os dispositivos ligam ou desligam. Ainda não se sabe qual será o efeito nesse dia.",
	"overview.presence_no_effect": "Até o momento, não há nenhum efeito conhecido da regra de presença neste dia.",
	"overview.presence_off": "{time} · {device}: Comando de desligamento devido à regra de presença.",
	"overview.presence_on": "{time} · {device}: Comando para ligar devido à regra de presença.",
	"overview.presence_skipped": "{time} · {device}: Uma ação programada foi ignorada devido à regra de presença.",
	"overview.sub_past": "{date} · retrospectiva",
	"overview.sub_plan": "{date} · só o plano",
	"overview.sub_today": "{date} · hoje",
	"overview.temp_all": "Temporariamente {state, select, on {ligado} other {desligado}}: modo automático suspenso até {until}.",
	"overview.temp_part": "{name} temporariamente {state, select, on {ligado} other {desligado}}: modo automático suspenso até {until}.",
	"overview.temp_some": "Temporariamente {state, select, on {ligado} other {desligado}} ({n, plural, one {# dispositivo} many {# dispositivos} other {# dispositivos}}): modo automático suspenso para {n, plural, one {ele} many {eles} other {eles}} até {until}.",
	"overview.today": "Hoje",
	"overview.tomorrow": "Amanhã",
	"overview.yesterday": "Ontem",
	"panel.admin_only": "Somente administradores podem usar o Decor Scheduler.",
	"panel.error": "Não foi possível carregar os dados.",
	"panel.menu": "Abrir barra lateral",
	"panel.retry": "Tentar novamente",
	"panel.title": "Decoração",
	"pattern.and": "e",
	"pattern.between": "entre",
	"pattern.fixed": "Fixo",
	"pattern.interval": "Intervalo",
	"pattern.jitter": "Deslocamento aleatório do horário de início ±",
	"pattern.like_on": "como ao ligar",
	"pattern.off_like_on": "Desligar da mesma forma que ao ligar",
	"pattern.random": "Ordem aleatória",
	"pattern.random_interval": "Aleatório",
	"pattern.reverse": "Inverter a ordem ao desligar",
	"pattern.sequential": "Um após o outro",
	"pattern.simultaneous": "Todos juntos",
	"presence.absent_after": "Ausente se nada for detectado por",
	"presence.add_helper": "Helper",
	"presence.add_motion": "Sensor de movimento / presença",
	"presence.add_tracker": "Pessoa / rastreador",
	"presence.bedroom_hint": "Sensores de movimento simples não detectam quem está dormindo – nos quartos, use uma pessoa ou um sensor de presença mmWave.",
	"presence.change": "Escolher entidade: {name}",
	"presence.choose": "Escolher\xA0…",
	"presence.early_off_at": "Horário do desligamento antecipado",
	"presence.early_off_when_present": "Desligar antes se houver alguém em casa",
	"presence.early_off_when_present_hint": "A partir do horário escolhido: alguém em casa → desliga; ninguém em casa → fica ligado até o fim normal.",
	"presence.kind_helper": "Helper",
	"presence.kind_motion": "Sensor de movimento / presença",
	"presence.kind_tracker": "Pessoa / rastreador",
	"presence.more": "{n, plural, one {Mais # resultado} many {Mais # resultados} other {Mais # resultados}}: refine a pesquisa.",
	"presence.need_source": "Adicione pelo menos uma fonte; caso contrário, não é possível salvar.",
	"presence.none": "Não importa",
	"presence.none_hint": "Só a programação conta.",
	"presence.none_summary": "Não importa",
	"presence.only_when_present": "Só quando houver alguém em casa",
	"presence.only_when_present_hint": "Ninguém em casa → desliga; alguém volta → liga de novo.",
	"presence.present_when": "Indica alguém em casa quando",
	"presence.remove_source_of": "Remover a fonte {name}",
	"presence.rule": "Regra",
	"presence.search": "Pesquisar por nome ou entidade",
	"presence.sources": "Fontes (basta que uma indique presença)",
	"presence.tracker_note": "Conta como ausente após pelo menos 10 minutos fora de casa.",
	"presence.when_off": "estiver desligado",
	"presence.when_on": "estiver ligado",
	"reason.away": "Desligado: ninguém em casa (faixa até {until})",
	"reason.early_end": "Desligado: o subgrupo termina antes (até {until})",
	"reason.early_off_present": "Desligado: alguém em casa após o horário de desligamento antecipado (faixa até {until})",
	"reason.manual": "{state, select, on {Ligado} off {Desligado} other {–}}: {source, select, user {acionado manualmente (no Home Assistant)} automation {acionado por uma automação (conta como manual)} other {acionado no dispositivo ou fora do Home Assistant}} desde {since}, válido até {until}",
	"reason.missing": "Ausente: {entity} não existe mais no Home Assistant",
	"reason.not_controlled.master_off": "Sem controle: interruptor geral desligado (modo automático de todos os grupos pausado)",
	"reason.not_controlled.off_season": "Sem controle: fora da temporada (próximo início: {until})",
	"reason.not_controlled.paused": "Sem controle: o modo automático do grupo está pausado",
	"reason.not_controlled.paused_until": "Sem controle: pausado até {until}",
	"reason.not_controlled.subgroup_paused": "Sem controle: o modo automático do subgrupo está pausado",
	"reason.not_today": "Desligado: nenhuma faixa de horário hoje",
	"reason.on_schedule": "Ligado: faixa de horário até {until}",
	"reason.presence_unclear": "presença incerta – vale a programação",
	"reason.schedule": "Desligado: fora das faixas de horário",
	"reason.temporary": "{state, select, on {Ligado} off {Desligado} other {–}}: temporariamente até {until}",
	"reason.unknown": "Motivo desconhecido ({code})",
	"reason.window_excluded": "Desligado: esta faixa de horário não é usada pelo subgrupo",
	"release.archive_mode": "Arquivar com ou sem dispositivos",
	"release.do_archive": "Arquivar",
	"release.do_delete": "Excluir",
	"release.do_remove-member": "Remover",
	"release.res_already_off": "já estava desligado",
	"release.res_not_reached": "dispositivo inacessível",
	"release.res_sent": "desligamento confirmado",
	"release.result": "Resultado por dispositivo",
	"release.text_archive": "O grupo {name} para de acionar e libera seus dispositivos.",
	"release.text_delete": "O grupo {name} será excluído definitivamente.",
	"release.text_remove-member": "{name} será liberado deste grupo.",
	"release.title_archive": "Arquivar {name}",
	"release.title_delete": "Excluir {name}",
	"release.title_remove-member": "Remover {name}",
	"release.turn_off": "Desligar os dispositivos agora",
	"release.turn_off_hint": "Um único comando para os dispositivos acessíveis; nada é repetido depois.",
	"release.with_devices": "Com dispositivos",
	"release.with_devices_hint": "A lista de dispositivos e os nomes de decoração continuam salvos.",
	"release.without_devices": "Sem dispositivos",
	"release.without_devices_hint": "Só as configurações são mantidas.",
	"replace.btn": "Substituir\xA0…",
	"replace.btn_of": "Substituir {name}",
	"replace.busy": "Já está em um grupo ativo – remova-o de lá primeiro.",
	"replace.do": "Substituir por este",
	"replace.hint": "O novo dispositivo assume o nome de decoração, o subgrupo e a posição. Ele não pode estar em outro grupo ativo.",
	"replace.self": "Dispositivo atual",
	"replace.title": "Substituir {name}",
	"search.active": "Grupo ativo",
	"search.also_archive": "Também no arquivo: {group}",
	"search.archive": "Só no arquivo",
	"search.assign_text": "Em qual grupo {device} deve entrar?",
	"search.blocked_by_groups": "Bloqueado: um membro deste grupo do HA está em outro grupo.",
	"search.free": "Não atribuído",
	"search.hint": "Nomes de decoração, nomes no Home Assistant e áreas, atuais ou anteriores.",
	"search.none": "Nada encontrado.",
	"search.only_archive": "Só no arquivo: {group}",
	"search.placeholder": "Pesquisar dispositivos",
	"search.short": "Pesquisar dispositivo",
	"search.title": "Encontrar um dispositivo",
	"search.to_group": "Para o grupo\xA0…",
	"season.devices_on": "{n, plural, one {# dispositivo ligado} many {# dispositivos ligados} other {# dispositivos ligados}}",
	"season.end": "Encerrar temporada",
	"season.end_effect": "Pausa o modo automático e exclui os nomes de decoração dos grupos escolhidos.",
	"season.end_title": "Encerrar temporada: {occasion}",
	"season.has_own_season": "O grupo tem temporada própria e para sozinho a partir de {date} de qualquer forma. Se você encerrar, o modo automático é desativado e o grupo não volta a iniciar sozinho no ano que vem.",
	"season.none": "Nenhum grupo correspondente.",
	"season.paused_hold": "Grupos pausados mantêm seus dispositivos reservados. Para liberá-los, arquive o grupo.",
	"season.start": "Iniciar temporada",
	"season.start_effect": "Reativa o modo automático e ajusta os dispositivos ao plano. Depois, informe os nomes de decoração.",
	"season.start_title": "Iniciar temporada: {occasion}",
	"settings.changes": "{n, plural, one {# alteração} many {# alterações} other {# alterações}}",
	"settings.dawn": "Regra do amanhecer",
	"settings.dawn_hint": "Dispositivos ligados manualmente fora de todas as faixas desligam ao nascer do sol +30 minutos.",
	"settings.docs": "Documentação",
	"settings.echo": "Janela de eco",
	"settings.echo_hint": "Durante esse tempo após um comando próprio, uma resposta correspondente do dispositivo conta como confirmação, e não como acionamento manual. Aumente se os dispositivos forem lentos.",
	"settings.group_removed": "grupo excluído",
	"settings.history_days": "Histórico (dias)",
	"settings.history_days_hint": "Por quanto tempo acionamentos e alterações ficam no histórico. Registros mais antigos são excluídos.",
	"settings.no_changes": "nenhuma alteração",
	"settings.restore": "Restaurar este estado",
	"settings.restore_affects": "Acionados imediatamente: {devices}",
	"settings.restore_affects_none": "Nenhum dispositivo é acionado imediatamente.",
	"settings.restore_errors": "Este estado não pode ser restaurado:",
	"settings.restore_removes": "Grupos que serão excluídos:",
	"settings.restore_runtime": "Pausas, operação manual e comandos temporários nunca são restaurados.",
	"settings.restore_skipped": "Ignorados (arquivados – restaure pelo arquivo):",
	"settings.restore_stale": "A configuração mudou nesse meio-tempo – prévia atualizada.",
	"settings.restore_text": "Restaurar o estado de {time}: {summary}",
	"settings.settle": "Tempo de estabilização após a inicialização",
	"settings.settle_hint": "Tempo de espera após reiniciar o Home Assistant para que todos os dispositivos possam informar o estado. Depois, o modo automático volta a seguir o plano.",
	"settings.state_off": "desligado",
	"settings.state_on": "ligado",
	"settings.title": "Configurações",
	"settings.tour": "Introdução e tour",
	"settings.undo": "Desfazer alterações",
	"settings.undo_empty": "Nenhum estado anterior.",
	"status.away": "Desligado: ninguém em casa",
	"status.early_off": "Desligado antes: alguém em casa",
	"status.manual_off": "Manual (desligado)",
	"status.manual_on": "Manual (ligado)",
	"status.no_devices": "Sem dispositivos",
	"status.not_today": "Sem faixa hoje",
	"status.off_schedule": "Desligado",
	"status.off_season": "Fora da temporada",
	"status.on_schedule": "Ligado",
	"status.partly_manual": "Parcialmente manual",
	"status.paused": "Pausado",
	"status.problem": "Problema",
	"status.switching": "Acionando",
	"status.temporary": "Temporário",
	"template.all_night": "A noite toda",
	"template.apply": "Aplicar modelo",
	"template.ask_text": "As faixas serão substituídas. {n, plural, one {Esta configuração de subgrupo deixa de valer:} many {Estas # configurações de subgrupos deixam de valer:} other {Estas # configurações de subgrupos deixam de valer:}}",
	"template.ask_title": "Aplicar o modelo {name}?",
	"template.ask_undo": "Você pode desfazer isso até salvar.",
	"template.custom": "Personalizado",
	"template.early_before": "{n}\xA0min antes do fim do grupo",
	"template.evening": "À noite",
	"template.loss_early": "{subgroup}: termina antes na faixa {window} ({what})",
	"template.loss_excluded": "{subgroup}: faixa {window} estava desmarcada",
	"template.morning_evening": "Manhã e noite",
	"timed.custom": "Outro\xA0…",
	"timed.date": "Data",
	"timed.do_temporary": "Definir",
	"timed.ends_at": "Termina: {when}",
	"timed.for": "Por",
	"timed.off": "Desligado",
	"timed.on": "Ligado",
	"timed.problem_duration_invalid": "Escolha uma duração.",
	"timed.problem_too_far": "Isso está longe demais no futuro.",
	"timed.problem_until_in_past": "O momento escolhido já passou.",
	"timed.problem_until_missing": "Escolha uma data e um horário.",
	"timed.state": "Acionar",
	"timed.temporary_btn": "Ligar/desligar temporariamente\xA0…",
	"timed.temporary_note": "Depois, o plano volta a valer (ou o estado anterior, se o grupo não estiver sob controle). Se alguém ligar ou desligar um dispositivo manualmente, o comando temporário termina só para esse dispositivo.",
	"timed.temporary_title": "Temporariamente: {name}",
	"timed.time": "Horário",
	"timed.until": "Ou até um momento",
	"timed.until_pick": "Até data e horário",
	"toast.added": "Dispositivo adicionado",
	"toast.archived": "Grupo arquivado",
	"toast.cleared": "De volta ao modo automático",
	"toast.created": "Grupo criado",
	"toast.deleted": "Grupo excluído",
	"toast.device_added_draft": "Adicionado – salve para aplicar",
	"toast.duplicated": "Grupo duplicado",
	"toast.master_off": "Modo automático pausado",
	"toast.master_on": "Modo automático retomado",
	"toast.moved": "Dispositivo movido",
	"toast.names_reset": "Nomes de decoração excluídos",
	"toast.removed": "Dispositivo removido",
	"toast.replaced": "Dispositivo substituído",
	"toast.restored": "Grupo restaurado",
	"toast.restored_config": "Estado restaurado",
	"toast.saved": "Salvo",
	"toast.season_ended": "Temporada encerrada",
	"toast.season_started": "Temporada iniciada",
	"toast.switched_off": "Desligado",
	"toast.switched_on": "Ligado",
	"toast.template_applied": "Modelo aplicado – as faixas foram substituídas.",
	"toast.template_saved": "Modelo salvo",
	"toast.temporary": "Comando temporário definido",
	"tour.choose": "Quer fazer um tour?",
	"tour.demo_banner": "Modo de demonstração – nada é salvo, nada é acionado",
	"tour.demo_note": "Modo de demonstração: nada foi alterado.",
	"tour.done": "Concluído",
	"tour.end": "Encerrar",
	"tour.idea1": "A decoração vem e vai, suas configurações ficam.",
	"tour.idea1_title": "A decoração vem e vai",
	"tour.idea2": "Você decide quando cada decoração acende – o grupo faz o resto, também após uma reinicialização ou uma queda da rede sem fio.",
	"tour.idea2_title": "Você decide quando",
	"tour.idea3": "Se algo não acende, o motivo aparece logo ao lado.",
	"tour.idea3_title": "Sempre um motivo",
	"tour.later": "Mais tarde",
	"tour.long": "Tour detalhado (14 passos)",
	"tour.s_archive": "Grupos arquivados nunca acionam nada e liberam seus dispositivos para outros grupos.",
	"tour.s_archive_title": "O arquivo",
	"tour.s_automation": "Desative-o para pausar o grupo. Comandos diretos continuam funcionando.",
	"tour.s_automation_title": "Modo automático de um grupo",
	"tour.s_dashboard": "Para as outras pessoas da casa, basta um dashboard comum com os interruptores dos grupos e o status – sem direitos de administrador.",
	"tour.s_dashboard_title": "Dashboards",
	"tour.s_editor": "Em “Quando”, defina uma cor e um brilho fixos ou uma mudança gradual para cada luz em uma faixa de horário.",
	"tour.s_editor_title": "O editor de grupos",
	"tour.s_groups": "Ative ou desative aqui o modo automático de cada grupo. Toque no nome para editar o grupo.",
	"tour.s_groups_title": "Grupos",
	"tour.s_help": "Abra a introdução de novo a qualquer momento com este botão.",
	"tour.s_help_title": "Ajuda",
	"tour.s_history": "Tudo o que os grupos decidiram, inclusive acionamentos ignorados.",
	"tour.s_history_title": "Histórico",
	"tour.s_manual": "Se alguém ligar ou desligar um dispositivo manualmente, esse estado é respeitado até o próximo acionamento previsto para esse dispositivo.",
	"tour.s_manual_title": "Operação manual",
	"tour.s_names": "Dê a cada tomada um nome temporário, como “Estrelas da janela”. No editor, você pode redefinir os nomes por grupo.",
	"tour.s_names_title": "Nomes de decoração",
	"tour.s_overview": "Veja uma programação por grupo e os avisos mais importantes.",
	"tour.s_overview_title": "A visão geral",
	"tour.s_search": "Encontre um dispositivo e veja a qual grupo ele pertence.",
	"tour.s_search_title": "Pesquisa",
	"tour.s_season": "No fim do Natal, encerre a temporada: o modo automático pausa e os nomes de decoração são excluídos. No ano que vem, inicie de novo.",
	"tour.s_season_title": "Encerrar e iniciar uma temporada",
	"tour.s_statusline": "As notificações informam, por exemplo, quais dispositivos estão inacessíveis.",
	"tour.s_statusline_title": "A linha de status",
	"tour.s_temporary": "Este interruptor liga ou desliga o grupo por um tempo ou até um horário. Depois, volta o plano. Se o modo automático estiver desativado, ele só liga e desliga.",
	"tour.s_temporary_title": "Ligar ou desligar temporariamente",
	"tour.s_timebar": "A barra mostra quando o grupo deve ficar ligado.",
	"tour.s_timebar_title": "A barra de 24 horas",
	"tour.short": "Tour rápido (5 passos)",
	"tour.step": "Passo {n} de {total}",
	"tour.title": "Introdução",
	"winskip.other": "outro motivo",
	"winskip.out_of_season": "fora da temporada",
	"winskip.sun_event_missing": "o evento solar necessário não ocorre neste dia",
	"winskip.weekday": "não neste dia da semana",
	"winskip.window_empty": "o fim não é depois do início",
	"winskip.window_invalid": "os limites se contradizem",
	"winskip.window_too_long": "a faixa teria mais de 24 horas"
}, ki = /* @__PURE__ */ t({ default: () => Ai }), Ai = {
	"archive.auto_on": "Ativar já o modo automático",
	"archive.blocked_note": "Resolva primeiro {n, plural, one {# conflito} many {# conflitos} other {# conflitos}}.",
	"archive.conflict_in": "{device} está em {group}",
	"archive.conflict_via": "(via {device})",
	"archive.conflicts_title": "Bloqueado: {n, plural, one {# dispositivo já está num grupo ativo} many {# dispositivos já estão em grupos ativos} other {# dispositivos já estão em grupos ativos}}",
	"archive.devices": "{n, plural, one {# dispositivo} many {# dispositivos} other {# dispositivos}}",
	"archive.empty": "O arquivo está vazio.",
	"archive.keep": "Manter",
	"archive.missing_title": "{n, plural, one {# dispositivo já não existe no Home Assistant} many {# dispositivos já não existem no Home Assistant} other {# dispositivos já não existem no Home Assistant}}",
	"archive.move_here": "Mover para aqui",
	"archive.move_marked": "Será movido para aqui ao restaurar (removido de lá sem desligar).",
	"archive.preview_none": "Nada é comutado de imediato.",
	"archive.preview_off": "Nada é comutado – o modo automático fica desativado até o ativar.",
	"archive.preview_title": "Comutados de imediato:",
	"archive.remove": "Remover",
	"archive.remove_there": "Remover de lá",
	"archive.restore": "Restaurar",
	"archive.restore_note": "Pausas antigas, funcionamento manual e comandos temporários nunca são reativados.",
	"archive.restore_title": "Restaurar {name}",
	"archive.since": "desde {date}",
	"archive.title": "Arquivo ({n})",
	"archive.will_keep": "Fica no grupo e é indicado como em falta.",
	"archive.will_remove": "Será removido após o restauro.",
	"archive.will_replace": "Será substituído por {name} após o restauro.",
	"chain.controlled": "O grupo está sob controlo (interruptor, modo automático, pausa, época)",
	"chain.early_end": "Fim antecipado do subgrupo não atingido",
	"chain.exists": "O dispositivo existe no Home Assistant",
	"chain.manual": "Sem funcionamento manual",
	"chain.on": "Caso contrário, ligado",
	"chain.presence": "A presença permite",
	"chain.temporary": "Sem comando temporário",
	"chain.window": "Dentro de uma janela horária",
	"check.duplicate_id": "Um ID está a ser utilizado mais do que uma vez.",
	"check.early_end_later_than_group": "Um subgrupo não pode terminar depois do grupo.",
	"check.early_off_never_effective": "“Desligar mais cedo” nunca fica dentro de uma janela horária e, por isso, nunca se aplica.",
	"check.early_off_without_time": "“Desligar mais cedo quando houver alguém em casa” precisa de uma hora.",
	"check.end_before_start": "A época termina antes de começar.",
	"check.group_archived": "O grupo está arquivado.",
	"check.invalid": "Definição inválida.",
	"check.invalid_anchor": "A data de referência da época é inválida.",
	"check.invalid_day": "Este mês não tem esse dia (época).",
	"check.invalid_entity": "Só interruptores e luzes podem ser dispositivos de decoração.",
	"check.invalid_id": "ID de grupo inválido.",
	"check.invalid_interval": "O intervalo entre as comutações é inválido (ao ligar e ao desligar).",
	"check.invalid_month": "O mês da época é inválido.",
	"check.invalid_time": "Indique as horas sem fuso horário.",
	"check.invalid_weekdays": "Escolha pelo menos um dia da semana.",
	"check.light_profile_needs_light": "Os perfis de iluminação só estão disponíveis para luzes.",
	"check.light_profile_unknown_member": "O perfil de iluminação refere-se a um dispositivo desconhecido.",
	"check.longer_than_a_year": "A época dura mais de um ano.",
	"check.member_conflict": "Um dispositivo já está noutro grupo ativo.",
	"check.negative_jitter": "O desvio aleatório não pode ser negativo.",
	"check.not_before_after_not_after": "“Não antes de” é posterior a “Não depois de”.",
	"check.offset_too_large": "O desvio de dias na época é demasiado grande.",
	"check.other": "Definição inválida.",
	"check.out_of_range": "Um valor numérico está fora do intervalo permitido.",
	"check.own_entity": "Os interruptores do próprio Decor Scheduler não podem ser dispositivos de decoração.",
	"check.presence_without_source": "A regra de presença precisa de uma fonte.",
	"check.schema": "Entrada inválida.",
	"check.stale_revision": "A configuração foi alterada entretanto. Recarregue.",
	"check.unknown_subgroup": "Um dispositivo refere-se a um subgrupo que não existe.",
	"check.unknown_window": "Um subgrupo refere-se a uma janela horária que não existe.",
	"check.window_never_valid": "Esta janela horária é ignorada todos os dias (o fim nunca é depois do início).",
	"common.back": "Retroceder",
	"common.cancel": "Cancelar",
	"common.close": "Fechar",
	"common.loading": "A carregar\xA0…",
	"common.minus1": "Menos 1",
	"common.minus30s": "Menos 30 segundos",
	"common.minus5": "Menos 5 minutos",
	"common.next": "Seguinte",
	"common.plus1": "Mais 1",
	"common.plus30s": "Mais 30 segundos",
	"common.plus5": "Mais 5 minutos",
	"common.undo": "Desfazer",
	"create.do": "Criar grupo",
	"create.template": "Modelo",
	"date.advent_1": "1.º domingo do Advento",
	"date.day": "Dia",
	"date.days": "dias",
	"date.easter_sunday": "Domingo de Páscoa",
	"date.fixed": "Data fixa",
	"date.month": "Mês",
	"device.actions": "Ações",
	"device.chain": "Cadeia de decisão agora",
	"device.clear": "Voltar ao modo automático",
	"device.control": "Controlo: {value}",
	"device.controlled": "o grupo está sob controlo",
	"device.events": "Eventos: {date}",
	"device.in_archive": "Só no arquivo: {group}",
	"device.missing_hint": "Este dispositivo já não existe no Home Assistant. Substitua-o por um novo (nome, subgrupo e posição são mantidos) ou remova-o.",
	"device.no_events": "Nenhum evento neste dia.",
	"device.open": "Abrir os detalhes de {name}",
	"device.remove": "Remover do grupo",
	"device.turn_off": "Desligar agora",
	"device.turn_on": "Ligar agora",
	"device.unassigned": "Este dispositivo não está em nenhum grupo ativo.",
	"device.week": "Últimos 7 dias",
	"discard.leave": "Descartar",
	"discard.stay": "Continuar a editar",
	"discard.text": "As suas alterações neste grupo ainda não foram guardadas.",
	"discard.title": "Descartar as alterações?",
	"edge.clock": "Hora",
	"edge.not_after": "Não depois de",
	"edge.not_before": "Não antes de",
	"edge.sunrise": "Nascer do sol",
	"edge.sunset": "Pôr do sol",
	"edge.time": "Hora fixa",
	"editor.add": "Adicionar",
	"editor.add_devices": "Dispositivos",
	"editor.add_subgroup": "Subgrupo",
	"editor.add_window": "Janela horária",
	"editor.advanced": "Mostrar definições avançadas",
	"editor.already_here": "já está aqui",
	"editor.as_text": "Mostrar como texto",
	"editor.clear_all": "Todos de volta ao modo automático",
	"editor.computed": "= {start}–{end} hoje",
	"editor.decor_name": "Nome de decoração",
	"editor.device_missing": "não existe no Home Assistant",
	"editor.devices": "Dispositivos ({n})",
	"editor.devices_n": "{n, plural, one {# dispositivo} many {# dispositivos} other {# dispositivos}}",
	"editor.discard": "Descartar",
	"editor.early_at": "A uma hora ou pelo sol",
	"editor.early_before_end": "Minutos antes do fim do grupo",
	"editor.early_end": "Termina mais cedo",
	"editor.early_none": "Não",
	"editor.end": "Fim",
	"editor.end_next_day": "Termina no dia seguinte",
	"editor.errors": "{n, plural, one {# problema} many {# problemas} other {# problemas}} – ainda não é possível guardar",
	"editor.help_devices": "As tomadas e luzes deste grupo. Nome de decoração = nome temporário para esta época (o nome no Home Assistant mantém-se). Um dispositivo só pode estar num grupo ativo – “Mover para aqui” trá-lo para este. “Substituir” troca uma tomada avariada e mantém nome, subgrupo e posição.",
	"editor.help_how": "Como os dispositivos são comutados no início e no fim de uma janela: todos ao mesmo tempo, um após o outro ou por ordem aleatória com pausas. Útil em redes sem fios fracas.",
	"editor.help_of": "Ajuda: {name}",
	"editor.help_presence": "A presença é opcional: só quando houver alguém em casa, ou terminar mais cedo quando houver alguém em casa. Sem dados de presença, aplica-se apenas a programação.",
	"editor.help_preview": "O que o grupo vai fazer hoje, amanhã ou nos próximos 7 dias com as definições atuais (incluindo as não guardadas).",
	"editor.help_subgroups": "Partes do grupo com regras próprias: desmarcar janelas, terminar mais cedo, presença própria. Atribua os dispositivos acima, em “Dispositivos”. A programação nunca liga um subgrupo fora das janelas do grupo.",
	"editor.help_when": "Janelas horárias em que a decoração está ligada: hora fixa ou nascer/pôr do sol ± minutos, opcionalmente só em alguns dias da semana. Os modelos substituem todas as janelas. A época limita o grupo inteiro a um período do ano, todos os anos.",
	"editor.how": "Como",
	"editor.impact": "Ao guardar, {n, plural, one {# dispositivo é ajustado de imediato ao plano} many {# dispositivos são ajustados de imediato ao plano} other {# dispositivos são ajustados de imediato ao plano}}",
	"editor.main_part": "Grupo principal",
	"editor.move_down": "Mover para baixo",
	"editor.move_here": "Mover para aqui",
	"editor.move_up": "Mover para cima",
	"editor.name": "Nome",
	"editor.names_reset": "Repor nomes de decoração\xA0…",
	"editor.names_reset_do": "Eliminar nomes",
	"editor.names_reset_text": "{n, plural, one {# nome será eliminado} many {# nomes serão eliminados} other {# nomes serão eliminados}}. Nada é comutado.",
	"editor.no_devices": "Ainda sem dispositivos",
	"editor.not_found": "Este grupo não existe.",
	"editor.occasion": "Ocasião",
	"editor.off": "Desligado",
	"editor.on": "Ligado",
	"editor.presence": "Presença",
	"editor.presence_inherit": "Igual ao grupo",
	"editor.presence_none": "Nenhuma",
	"editor.presence_own": "Própria",
	"editor.preview": "Pré-visualização do dia",
	"editor.preview_day_none": "Nada previsto.",
	"editor.preview_none": "Nada previsto para hoje",
	"editor.preview_sticky": "Hoje: liga {on} · desliga {off}",
	"editor.preview_today": "Hoje",
	"editor.preview_tomorrow": "Amanhã",
	"editor.preview_week": "7 dias",
	"editor.pv_off": "Desligar: {what}",
	"editor.pv_on": "Ligar: {what}",
	"editor.reload": "Recarregar",
	"editor.remote_changed": "Este grupo foi alterado noutro lado. As suas edições ainda não foram guardadas.",
	"editor.remove_device": "Remover {name}",
	"editor.remove_subgroup_of": "Remover o subgrupo {name}",
	"editor.remove_window": "Remover janela",
	"editor.save": "Guardar",
	"editor.save_bar": "Guardar",
	"editor.season": "Só num período do ano",
	"editor.season_from": "De (inclusive)",
	"editor.season_hint": "Repete-se automaticamente todos os anos.",
	"editor.season_on": "época",
	"editor.season_suggest": "Usar a sugestão para esta ocasião",
	"editor.season_title": "Período do ano",
	"editor.season_to": "Até (inclusive)",
	"editor.start": "Início",
	"editor.sub_assign": "Atribuir dispositivos",
	"editor.sub_assign_hint": "Ainda não há dispositivos. Atribua-os acima, em “Dispositivos”: escolha o subgrupo de cada dispositivo.",
	"editor.sub_auto_hint": "Desativado: o modo automático deixa de comutar qualquer dispositivo deste subgrupo, mesmo nos horários do grupo principal. Continua a ser possível ligar e desligar manualmente.",
	"editor.sub_auto_now": "Tem efeito imediato, sem guardar.",
	"editor.sub_auto_on": "Ligar e desligar os dispositivos automaticamente",
	"editor.sub_auto_unsaved": "Disponível assim que o subgrupo for guardado.",
	"editor.sub_general": "Nome e dispositivos",
	"editor.sub_no_rules": "sem regras próprias",
	"editor.sub_rules_hint": "Desativado: as regras próprias deste subgrupo (janelas, fim antecipado, presença) são ignoradas e os dispositivos funcionam exatamente como o grupo principal. As regras continuam guardadas.",
	"editor.sub_rules_ignored": "Regras ignoradas",
	"editor.sub_rules_on": "Aplicar regras próprias",
	"editor.sub_without": "sem {windows}",
	"editor.subgroup": "Subgrupo",
	"editor.subgroup_name": "Nome do subgrupo",
	"editor.subgroup_presence": "Presença do subgrupo",
	"editor.subgroup_unnamed": "Subgrupo",
	"editor.subgroup_windows": "Janelas usadas por este subgrupo",
	"editor.subgroups": "Subgrupos ({n})",
	"editor.subgroups_empty_short": "Nenhum – tudo é comutado em conjunto",
	"editor.subgroups_explain": "Os subgrupos são comutados com o grupo e só podem restringir – por exemplo, terminar mais cedo ou ter presença própria.",
	"editor.templates": "Modelos",
	"editor.unnamed": "Grupo sem nome",
	"editor.unsaved": "Alterações não guardadas",
	"editor.weekdays": "Dias da semana",
	"editor.when": "Quando",
	"editor.when_none": "Ainda sem janela horária",
	"editor.window_name": "Nome da janela",
	"editor.window_skipped": "Janela ignorada hoje ({reason})",
	"editor.window_unnamed": "Janela",
	"error.device_conflict": "Um dispositivo já está noutro grupo ativo.",
	"error.duration_or_until": "Indique apenas uma opção: duração ou hora de fim.",
	"error.entity_required": "Escolha um dispositivo.",
	"error.error": "Algo correu mal.",
	"error.group_archived": "Um grupo arquivado não pode ser editado. Restaure-o primeiro.",
	"error.group_or_config": "Erro interno: falta o grupo ou o rascunho.",
	"error.invalid_config": "As definições são inválidas.",
	"error.invalid_group": "O grupo é inválido.",
	"error.no_dawn": "Hoje não há amanhecer (o sol não nasce).",
	"error.not_loaded": "O Decor Scheduler não está carregado.",
	"error.revision_required": "Erro interno: falta o estado. Recarregue.",
	"error.same_group": "O dispositivo já está neste grupo.",
	"error.stale_revision": "Houve uma alteração entretanto. Recarregue e tente novamente.",
	"error.unauthorized": "Só os administradores podem fazer isto.",
	"error.unknown_group": "Este grupo já não existe. Recarregue.",
	"error.unknown_history": "Este estado guardado já não existe.",
	"error.unknown_member": "Este dispositivo já não faz parte do grupo. Recarregue.",
	"error.unknown_subgroup": "Este subgrupo já não existe. Recarregue.",
	"error.unknown_template": "Este modelo já não existe.",
	"error.until_in_past": "A hora já passou.",
	"exec.failed": "falhou",
	"exec.pending": "a aguardar confirmação",
	"exec.unavailable": "inacessível",
	"group.archive": "Arquivar",
	"group.automation": "Modo automático",
	"group.automation_of": "Modo automático de {name}",
	"group.automation_off": "desativado",
	"group.automation_on": "ativo",
	"group.automation_paused": "em pausa",
	"group.by_hand": "ligar ou desligar manualmente",
	"group.copy_name": "{name} (cópia)",
	"group.count_on": "{on} de {total} ligados",
	"group.delete": "Eliminar",
	"group.duplicate": "Duplicar",
	"group.manual_of": "Ligar ou desligar manualmente {name}",
	"group.more": "Mais ações para {name}",
	"group.next": "Próxima comutação: {when}",
	"group.next_none": "Nenhuma comutação prevista",
	"group.now": "{state, select, on {Ligado agora} other {Desligado agora}}",
	"group.open": "Abrir o grupo {name}",
	"group.save_template": "Guardar como modelo",
	"group.unreachable": "Inacessíveis: {n}",
	"groups.count": "{n, plural, one {# grupo} many {# grupos} other {# grupos}}",
	"groups.new": "Grupo",
	"groups.subtitle": "{groups, plural, one {# grupo ativo} many {# grupos ativos} other {# grupos ativos}} · {occasions, plural, one {# ocasião} many {# ocasiões} other {# ocasiões}}",
	"hist.action.baseline": "estado inicial",
	"hist.action.config_apply": "configuração aplicada",
	"hist.action.entity_renamed": "dispositivo com novo nome no Home Assistant",
	"hist.action.group_archive": "grupo arquivado",
	"hist.action.group_create": "grupo criado",
	"hist.action.group_delete": "grupo eliminado",
	"hist.action.group_duplicate": "grupo duplicado",
	"hist.action.group_restore": "grupo restaurado",
	"hist.action.group_update": "grupo editado",
	"hist.action.member_add": "dispositivo adicionado",
	"hist.action.member_move": "dispositivo movido",
	"hist.action.member_remove": "dispositivo removido",
	"hist.action.member_reorder": "ordem alterada",
	"hist.action.member_replace": "dispositivo substituído",
	"hist.action.member_set": "dispositivo editado",
	"hist.action.names_reset": "nomes de decoração repostos",
	"hist.action.other": "alteração",
	"hist.action.restore": "estado anterior restaurado",
	"hist.action.season_end": "época terminada",
	"hist.action.season_start": "época iniciada",
	"hist.action.settings": "definições alteradas",
	"hist.back_online": "Dispositivo novamente acessível",
	"hist.command": "{state, select, on {Ligado} off {Desligado} other {Comutado}} ({reason})",
	"hist.config": "Configuração alterada: {action}",
	"hist.debounce": "O dispositivo indica {state, select, on {ligado} off {desligado} other {uma alteração}} – a aguardar um pouco para ver se se mantém",
	"hist.external_ignored": "Comutação externa ignorada, o grupo não está sob controlo ({source, select, user {utilizador} automation {automatização} other {no dispositivo ou fora do HA}})",
	"hist.failed": "Falha ao {state, select, on {ligar} off {desligar} other {comutar}}",
	"hist.ha_start": "Home Assistant iniciado",
	"hist.ha_stop": "Home Assistant parado",
	"hist.history_gap_offline": "O Home Assistant esteve desligado – as comutações em falta são recuperadas",
	"hist.history_gap_unknown": "O Home Assistant terminou inesperadamente – duração da paragem desconhecida, as comutações em falta são recuperadas",
	"hist.manual_detected": "{state, select, on {Ligado} off {Desligado} other {Comutado}} externamente ({source, select, user {por um utilizador} automation {por uma automatização} other {no dispositivo ou fora do Home Assistant}}) – funcionamento manual",
	"hist.member_conflict": "Dispositivo em dois grupos",
	"hist.not_reached": "Dispositivo inacessível ({reason})",
	"hist.offline": "Inacessível ao {state, select, on {ligar} off {desligar} other {comutar}} ({reason})",
	"hist.ov.absence_began": "já não há ninguém em casa",
	"hist.ov.dawn": "amanhecer (+30 min)",
	"hist.ov.early_off_time": "desligar mais cedo",
	"hist.ov.max_48h": "após 48 horas",
	"hist.ov.switch_point": "próximo ponto de comutação",
	"hist.override_dropped": "Funcionamento manual descartado, o grupo não está sob controlo",
	"hist.override_ended": "Funcionamento manual terminado ({reason})",
	"hist.override_ended_plain": "Funcionamento manual terminado",
	"hist.override_expired_offline": "O funcionamento manual terminou enquanto o dispositivo estava offline",
	"hist.pause_ended": "Pausa terminada",
	"hist.presence.absent": "ninguém em casa",
	"hist.presence.present": "alguém em casa",
	"hist.presence.unknown": "sem dados",
	"hist.presence_changed": "Presença: {from} → {to}",
	"hist.reason.added": "novo no grupo",
	"hist.reason.automation_on": "modo automático ativado",
	"hist.reason.back_online": "dispositivo novamente acessível",
	"hist.reason.clear_override": "regresso ao modo automático",
	"hist.reason.config_saved": "definições guardadas",
	"hist.reason.dawn": "amanhecer (+30 min)",
	"hist.reason.direct": "comando direto",
	"hist.reason.early_off_time": "desligar mais cedo",
	"hist.reason.echo_correction": "correção após resposta do dispositivo",
	"hist.reason.other": "outro motivo",
	"hist.reason.pause_ended": "pausa terminada",
	"hist.reason.plan": "programação",
	"hist.reason.presence": "presença",
	"hist.reason.reconcile": "ajuste ao plano",
	"hist.reason.release": "libertação",
	"hist.reason.restored": "grupo restaurado",
	"hist.reason.retry": "nova tentativa",
	"hist.reason.retry_dropped": "nova tentativa cancelada",
	"hist.reason.season_end": "época terminada",
	"hist.reason.temporary": "comando temporário",
	"hist.reason.temporary_ended": "“Temporário” terminado",
	"hist.reason.temporary_restore": "estado antes de “Temporário”",
	"hist.release": "Libertado",
	"hist.skip.away": "ninguém em casa",
	"hist.skip.early_end": "o subgrupo termina mais cedo",
	"hist.skip.early_off_present": "desligado mais cedo porque há alguém em casa",
	"hist.skip.manual": "modo manual",
	"hist.skip.missing": "dispositivo em falta",
	"hist.skip.not_controlled": "o grupo não está sob controlo",
	"hist.skip.not_today": "nenhuma janela horária hoje",
	"hist.skip.on_schedule": "já de acordo com a programação",
	"hist.skip.other": "outro motivo",
	"hist.skip.retry_obsolete": "nova tentativa desatualizada",
	"hist.skip.schedule": "a programação indica o contrário",
	"hist.skip.send_obsolete": "desatualizado antes do envio",
	"hist.skip.temporary": "“Temporário” tem prioridade",
	"hist.skip.window_excluded": "a janela horária não se aplica hoje",
	"hist.skipped": "{what, select, on {Ligar} off {Desligar} other {Comando}} ignorado – {reason}",
	"hist.temporary_dropped_offline": "Comando temporário descartado enquanto o dispositivo estava offline",
	"hist.temporary_ended": "Comando temporário terminado",
	"hist.unavailable": "Dispositivo inacessível",
	"hist.waiting_stagger": "A aguardar a vez na sequência",
	"history.all_groups": "Todos os grupos",
	"history.config_only": "Só alterações de configuração",
	"history.empty": "Ainda nada registado.",
	"history.filter": "Filtro",
	"history.group": "Grupo",
	"history.only_deviations": "Só desvios e problemas",
	"history.unknown_user": "desconhecido",
	"legend.now": "agora {time}",
	"legend.soll": "ligado previsto",
	"light_profile.add": "Adicionar luz…",
	"light_profile.add_point": "Adicionar ponto",
	"light_profile.both": "Cor e luminosidade",
	"light_profile.brightness": "Só luminosidade",
	"light_profile.brightness_pct": "Luminosidade (%)",
	"light_profile.color_only": "Só cor",
	"light_profile.controls": "Valores a controlar",
	"light_profile.fixed": "Valor fixo",
	"light_profile.help": "Sem um perfil de iluminação, o programador limita-se a ligar e desligar as luzes. Altera apenas os valores que selecionar. Um ponto define um valor fixo. Vários pontos criam uma alteração gradual com atualizações a cada minuto.",
	"light_profile.none": "Só ligar/desligar",
	"light_profile.point": "{percent}% da janela horária",
	"light_profile.remove": "Remover o perfil de iluminação para {name}",
	"light_profile.remove_point": "Remover ponto: {point}",
	"light_profile.rgb": "Cor",
	"light_profile.title": "Perfis de iluminação",
	"master.pause": "Pausar tudo",
	"master.pause_text": "Enquanto o interruptor geral estiver desligado, nada é comutado automaticamente. Os comandos diretos continuam a funcionar. Os grupos mantêm as suas definições.",
	"master.paused": "em pausa",
	"master.resume": "Retomar",
	"master.resume_text": "Todos os grupos sob controlo são ajustados de imediato ao plano.",
	"master.running": "em execução",
	"master.title": "Modo automático (todos os grupos)",
	"names.none": "Nenhum nome a eliminar neste âmbito.",
	"names.reset_subgroup": "Repor os nomes deste subgrupo\xA0…",
	"names.scope": "Que nomes?",
	"names.scope_group": "Grupo inteiro",
	"names.scope_main": "Só o grupo principal (sem subgrupos)",
	"names.scope_member": "Um único dispositivo",
	"names.scope_subgroup": "Subgrupo {name}",
	"nav.groups": "Grupos",
	"nav.history": "Histórico",
	"nav.overview": "Visão geral",
	"nav.search": "Procurar",
	"notice.conflict": "{device} está em dois grupos ativos.",
	"notice.count": "{n, plural, one {# aviso} many {# avisos} other {# avisos}}",
	"notice.failed": "Falha ao comutar {device} após várias tentativas.",
	"notice.manual": "{device} foi comutado no dispositivo ou fora do Home Assistant.",
	"notice.manual_automation": "{device} foi comutado por outra automatização.",
	"notice.missing": "{device} já não existe no Home Assistant (grupo {group}).",
	"notice.more": "{n, plural, one {+# outro} many {+# outros} other {+# outros}}",
	"notice.none": "Nada a assinalar.",
	"notice.offline": "{device} está inacessível – será ligado quando voltar.",
	"notice.source": "Uma fonte de presença está inacessível ({device}).",
	"notice.title": "Avisos",
	"occasion.fasching": "Carnaval",
	"occasion.feier": "Festa",
	"occasion.fruehling": "Primavera",
	"occasion.ganzjaehrig": "Todo o ano",
	"occasion.halloween": "Halloween",
	"occasion.herbst": "Outono",
	"occasion.ostern": "Páscoa",
	"occasion.sommer": "Verão",
	"occasion.sonstiges": "Outros",
	"occasion.weihnachten": "Natal",
	"occasion.winter": "Inverno",
	"overview.day_choice": "Escolher dia",
	"overview.device_note": "{device}: {note}",
	"overview.empty_text": "Crie um grupo para as suas tomadas e candeeiros de decoração, defina quando se acendem e o grupo faz o resto.",
	"overview.empty_title": "Ainda não há grupos de decoração",
	"overview.group_plan": "Programação para {name} em {day}",
	"overview.hold": "{reason, select, master_off {Modo automático de todos os grupos desativado} paused_until {Modo automático em pausa até {until}} off_season {Fora de época} subgroup_paused {Modo automático do subgrupo desativado} other {Modo automático desativado}}. Aqui só é possível ligar ou desligar, sem hora de fim.",
	"overview.master_off": "O modo automático está em pausa: nada é comutado automaticamente.",
	"overview.no_devices": "Ainda não há dispositivos neste grupo.",
	"overview.offline": "{device} está offline.",
	"overview.only_noteworthy": "Só o que merece atenção",
	"overview.part_manual": "Alterado manualmente.",
	"overview.pick_day": "Escolha uma data",
	"overview.plan_loading": "A carregar a programação…",
	"overview.plan_retry": "Não foi possível carregar a programação – tente novamente",
	"overview.presence_effect": "A regra de presença afeta o funcionamento dos dispositivos nesse dia.",
	"overview.presence_future": "A presença pode mudar quando os dispositivos são ligados ou desligados. Ainda não se conhece o efeito nesse dia.",
	"overview.presence_no_effect": "Até ao momento, não se verifica qualquer efeito da regra de presença neste dia.",
	"overview.presence_off": "{time} · {device}: Comando para desligar devido à regra de presença.",
	"overview.presence_on": "{time} · {device}: Comando para ligar devido à regra de presença.",
	"overview.presence_skipped": "{time} · {device}: Foi ignorada uma ação programada devido à regra de presença.",
	"overview.sub_past": "{date} · retrospetiva",
	"overview.sub_plan": "{date} · só o plano",
	"overview.sub_today": "{date} · hoje",
	"overview.temp_all": "Temporariamente {state, select, on {ligado} other {desligado}}: modo automático suspenso até {until}.",
	"overview.temp_part": "{name} temporariamente {state, select, on {ligado} other {desligado}}: modo automático suspenso até {until}.",
	"overview.temp_some": "Temporariamente {state, select, on {ligado} other {desligado}} ({n, plural, one {# dispositivo} many {# dispositivos} other {# dispositivos}}): modo automático suspenso para {n, plural, one {este} many {estes} other {estes}} até {until}.",
	"overview.today": "Hoje",
	"overview.tomorrow": "Amanhã",
	"overview.yesterday": "Ontem",
	"panel.admin_only": "Só os administradores podem utilizar o Decor Scheduler.",
	"panel.error": "Não foi possível carregar os dados.",
	"panel.menu": "Abrir a barra lateral",
	"panel.retry": "Voltar a tentar",
	"panel.title": "Decoração",
	"pattern.and": "e",
	"pattern.between": "entre",
	"pattern.fixed": "Fixo",
	"pattern.interval": "Intervalo",
	"pattern.jitter": "Desvio aleatório da hora de início ±",
	"pattern.like_on": "como ao ligar",
	"pattern.off_like_on": "Desligar da mesma forma que ao ligar",
	"pattern.random": "Ordem aleatória",
	"pattern.random_interval": "Aleatório",
	"pattern.reverse": "Inverter a ordem ao desligar",
	"pattern.sequential": "Um após o outro",
	"pattern.simultaneous": "Todos ao mesmo tempo",
	"presence.absent_after": "Ausente se nada for detetado durante",
	"presence.add_helper": "Auxiliar",
	"presence.add_motion": "Sensor de movimento / presença",
	"presence.add_tracker": "Pessoa / localizador",
	"presence.bedroom_hint": "Sensores de movimento simples não detetam quem está a dormir – nos quartos, utilize uma pessoa ou um sensor de presença mmWave.",
	"presence.change": "Escolher entidade: {name}",
	"presence.choose": "Escolher\xA0…",
	"presence.early_off_at": "Hora para desligar mais cedo",
	"presence.early_off_when_present": "Desligar mais cedo se houver alguém em casa",
	"presence.early_off_when_present_hint": "A partir da hora escolhida: alguém em casa → desliga; ninguém em casa → fica ligado até ao fim normal.",
	"presence.kind_helper": "Auxiliar",
	"presence.kind_motion": "Sensor de movimento / presença",
	"presence.kind_tracker": "Pessoa / localizador",
	"presence.more": "{n, plural, one {Mais # resultado} many {Mais # resultados} other {Mais # resultados}}: refine a pesquisa.",
	"presence.need_source": "Adicione pelo menos uma fonte; caso contrário, não é possível guardar.",
	"presence.none": "Indiferente",
	"presence.none_hint": "Só a programação conta.",
	"presence.none_summary": "Indiferente",
	"presence.only_when_present": "Só quando houver alguém em casa",
	"presence.only_when_present_hint": "Ninguém em casa → desliga; alguém regressa → volta a ligar.",
	"presence.present_when": "Indica alguém em casa quando",
	"presence.remove_source_of": "Remover a fonte {name}",
	"presence.rule": "Regra",
	"presence.search": "Procurar por nome ou entidade",
	"presence.sources": "Fontes (basta que uma indique presença)",
	"presence.tracker_note": "Conta como ausente após pelo menos 10 minutos fora de casa.",
	"presence.when_off": "estiver desligado",
	"presence.when_on": "estiver ligado",
	"reason.away": "Desligado: ninguém em casa (janela até {until})",
	"reason.early_end": "Desligado: o subgrupo termina mais cedo (até {until})",
	"reason.early_off_present": "Desligado: alguém em casa após a hora de desligar mais cedo (janela até {until})",
	"reason.manual": "{state, select, on {Ligado} off {Desligado} other {–}}: {source, select, user {comutado manualmente (no Home Assistant)} automation {comutado por uma automatização (conta como manual)} other {comutado no dispositivo ou fora do Home Assistant}} desde {since}, válido até {until}",
	"reason.missing": "Em falta: {entity} já não existe no Home Assistant",
	"reason.not_controlled.master_off": "Sem controlo: interruptor geral desligado (modo automático de todos os grupos em pausa)",
	"reason.not_controlled.off_season": "Sem controlo: fora de época (próximo início: {until})",
	"reason.not_controlled.paused": "Sem controlo: o modo automático do grupo está em pausa",
	"reason.not_controlled.paused_until": "Sem controlo: em pausa até {until}",
	"reason.not_controlled.subgroup_paused": "Sem controlo: o modo automático do subgrupo está em pausa",
	"reason.not_today": "Desligado: nenhuma janela horária hoje",
	"reason.on_schedule": "Ligado: janela horária até {until}",
	"reason.presence_unclear": "presença incerta – aplica-se a programação",
	"reason.schedule": "Desligado: fora das janelas horárias",
	"reason.temporary": "{state, select, on {Ligado} off {Desligado} other {–}}: temporariamente até {until}",
	"reason.unknown": "Motivo desconhecido ({code})",
	"reason.window_excluded": "Desligado: esta janela horária não é usada pelo subgrupo",
	"release.archive_mode": "Arquivar com ou sem dispositivos",
	"release.do_archive": "Arquivar",
	"release.do_delete": "Eliminar",
	"release.do_remove-member": "Remover",
	"release.res_already_off": "já estava desligado",
	"release.res_not_reached": "dispositivo inacessível",
	"release.res_sent": "confirmado como desligado",
	"release.result": "Resultado por dispositivo",
	"release.text_archive": "O grupo {name} deixa de comutar e liberta os seus dispositivos.",
	"release.text_delete": "O grupo {name} será eliminado definitivamente.",
	"release.text_remove-member": "{name} será libertado deste grupo.",
	"release.title_archive": "Arquivar {name}",
	"release.title_delete": "Eliminar {name}",
	"release.title_remove-member": "Remover {name}",
	"release.turn_off": "Desligar já os dispositivos",
	"release.turn_off_hint": "Um único comando para os dispositivos acessíveis; nada é repetido mais tarde.",
	"release.with_devices": "Com dispositivos",
	"release.with_devices_hint": "A lista de dispositivos e os nomes de decoração continuam guardados.",
	"release.without_devices": "Sem dispositivos",
	"release.without_devices_hint": "Só as definições são mantidas.",
	"replace.btn": "Substituir\xA0…",
	"replace.btn_of": "Substituir {name}",
	"replace.busy": "Já está num grupo ativo – remova-o primeiro de lá.",
	"replace.do": "Substituir por este",
	"replace.hint": "O novo dispositivo fica com o nome de decoração, o subgrupo e a posição. Não pode estar noutro grupo ativo.",
	"replace.self": "Dispositivo atual",
	"replace.title": "Substituir {name}",
	"search.active": "Grupo ativo",
	"search.also_archive": "Também no arquivo: {group}",
	"search.archive": "Só no arquivo",
	"search.assign_text": "Em que grupo deve entrar {device}?",
	"search.blocked_by_groups": "Bloqueado: um membro deste grupo do HA está noutro grupo.",
	"search.free": "Não atribuído",
	"search.hint": "Nomes de decoração, nomes no Home Assistant e áreas, atuais ou anteriores.",
	"search.none": "Nada encontrado.",
	"search.only_archive": "Só no arquivo: {group}",
	"search.placeholder": "Procurar dispositivos",
	"search.short": "Procurar dispositivo",
	"search.title": "Encontrar um dispositivo",
	"search.to_group": "Para o grupo\xA0…",
	"season.devices_on": "{n, plural, one {# dispositivo ligado} many {# dispositivos ligados} other {# dispositivos ligados}}",
	"season.end": "Terminar a época",
	"season.end_effect": "Coloca o modo automático em pausa e elimina os nomes de decoração dos grupos escolhidos.",
	"season.end_title": "Terminar a época: {occasion}",
	"season.has_own_season": "O grupo tem época própria e para sozinho a partir de {date} de qualquer forma. Se a terminar, o modo automático é desativado e o grupo não volta a iniciar sozinho no próximo ano.",
	"season.none": "Nenhum grupo correspondente.",
	"season.paused_hold": "Os grupos em pausa mantêm os seus dispositivos reservados. Para os libertar, arquive o grupo.",
	"season.start": "Iniciar a época",
	"season.start_effect": "Reativa o modo automático e ajusta os dispositivos ao plano. Depois, introduza os nomes de decoração.",
	"season.start_title": "Iniciar a época: {occasion}",
	"settings.changes": "{n, plural, one {# alteração} many {# alterações} other {# alterações}}",
	"settings.dawn": "Regra do amanhecer",
	"settings.dawn_hint": "Os dispositivos ligados manualmente fora de todas as janelas desligam-se ao nascer do sol +30 minutos.",
	"settings.docs": "Documentação",
	"settings.echo": "Janela de eco",
	"settings.echo_hint": "Durante este tempo após um comando próprio, uma resposta correspondente do dispositivo conta como confirmação e não como comutação manual. Aumente-o se os dispositivos forem lentos.",
	"settings.group_removed": "grupo eliminado",
	"settings.history_days": "Histórico (dias)",
	"settings.history_days_hint": "Durante quanto tempo as comutações e alterações ficam no histórico. As entradas mais antigas são eliminadas.",
	"settings.no_changes": "nenhuma alteração",
	"settings.restore": "Restaurar este estado",
	"settings.restore_affects": "Comutados de imediato: {devices}",
	"settings.restore_affects_none": "Nenhum dispositivo é comutado de imediato.",
	"settings.restore_errors": "Não é possível restaurar este estado:",
	"settings.restore_removes": "Grupos que serão eliminados:",
	"settings.restore_runtime": "Pausas, funcionamento manual e comandos temporários nunca são restaurados.",
	"settings.restore_skipped": "Ignorados (arquivados – restaurar a partir do arquivo):",
	"settings.restore_stale": "A configuração mudou entretanto – pré-visualização atualizada.",
	"settings.restore_text": "Restaurar o estado de {time}: {summary}",
	"settings.settle": "Tempo de estabilização após o arranque",
	"settings.settle_hint": "Tempo de espera após reiniciar o Home Assistant para que todos os dispositivos possam comunicar o estado. Depois, o modo automático volta a seguir o plano.",
	"settings.state_off": "desligado",
	"settings.state_on": "ligado",
	"settings.title": "Definições",
	"settings.tour": "Introdução e visita guiada",
	"settings.undo": "Desfazer alterações",
	"settings.undo_empty": "Nenhum estado anterior.",
	"status.away": "Desligado: ninguém em casa",
	"status.early_off": "Desligado mais cedo: alguém em casa",
	"status.manual_off": "Manual (desligado)",
	"status.manual_on": "Manual (ligado)",
	"status.no_devices": "Sem dispositivos",
	"status.not_today": "Sem janela hoje",
	"status.off_schedule": "Desligado",
	"status.off_season": "Fora de época",
	"status.on_schedule": "Ligado",
	"status.partly_manual": "Parcialmente manual",
	"status.paused": "Em pausa",
	"status.problem": "Problema",
	"status.switching": "A comutar",
	"status.temporary": "Temporário",
	"template.all_night": "Toda a noite",
	"template.apply": "Aplicar modelo",
	"template.ask_text": "As janelas serão substituídas. {n, plural, one {Esta definição de subgrupo deixa de se aplicar:} many {Estas # definições de subgrupos deixam de se aplicar:} other {Estas # definições de subgrupos deixam de se aplicar:}}",
	"template.ask_title": "Aplicar o modelo {name}?",
	"template.ask_undo": "Pode desfazer isto até guardar.",
	"template.custom": "Personalizado",
	"template.early_before": "{n}\xA0min antes de o grupo terminar",
	"template.evening": "À noite",
	"template.loss_early": "{subgroup}: termina mais cedo na janela {window} ({what})",
	"template.loss_excluded": "{subgroup}: a janela {window} estava desmarcada",
	"template.morning_evening": "Manhã e noite",
	"timed.custom": "Outro\xA0…",
	"timed.date": "Data",
	"timed.do_temporary": "Definir",
	"timed.ends_at": "Termina: {when}",
	"timed.for": "Durante",
	"timed.off": "Desligado",
	"timed.on": "Ligado",
	"timed.problem_duration_invalid": "Escolha uma duração.",
	"timed.problem_too_far": "O momento escolhido está demasiado longe no futuro.",
	"timed.problem_until_in_past": "O momento escolhido já passou.",
	"timed.problem_until_missing": "Escolha uma data e uma hora.",
	"timed.state": "Comutar",
	"timed.temporary_btn": "Ligar/desligar temporariamente\xA0…",
	"timed.temporary_note": "Depois, o plano volta a aplicar-se (ou o estado anterior, se o grupo não estiver sob controlo). Se alguém ligar ou desligar um dispositivo manualmente, o comando temporário termina só para esse dispositivo.",
	"timed.temporary_title": "Temporariamente: {name}",
	"timed.time": "Hora",
	"timed.until": "Ou até um momento",
	"timed.until_pick": "Até data e hora",
	"toast.added": "Dispositivo adicionado",
	"toast.archived": "Grupo arquivado",
	"toast.cleared": "De volta ao modo automático",
	"toast.created": "Grupo criado",
	"toast.deleted": "Grupo eliminado",
	"toast.device_added_draft": "Adicionado – guarde para aplicar",
	"toast.duplicated": "Grupo duplicado",
	"toast.master_off": "Modo automático em pausa",
	"toast.master_on": "Modo automático retomado",
	"toast.moved": "Dispositivo movido",
	"toast.names_reset": "Nomes de decoração eliminados",
	"toast.removed": "Dispositivo removido",
	"toast.replaced": "Dispositivo substituído",
	"toast.restored": "Grupo restaurado",
	"toast.restored_config": "Estado restaurado",
	"toast.saved": "Guardado",
	"toast.season_ended": "Época terminada",
	"toast.season_started": "Época iniciada",
	"toast.switched_off": "Desligado",
	"toast.switched_on": "Ligado",
	"toast.template_applied": "Modelo aplicado – as janelas foram substituídas.",
	"toast.template_saved": "Modelo guardado",
	"toast.temporary": "Comando temporário definido",
	"tour.choose": "Quer fazer uma visita guiada?",
	"tour.demo_banner": "Modo de demonstração – nada é guardado, nada é comutado",
	"tour.demo_note": "Modo de demonstração: nada foi alterado.",
	"tour.done": "Concluído",
	"tour.end": "Terminar",
	"tour.idea1": "A decoração vem e vai, as suas definições ficam.",
	"tour.idea1_title": "A decoração vem e vai",
	"tour.idea2": "Decide quando cada decoração se acende – o grupo faz o resto, também após um reinício ou uma falha da rede sem fios.",
	"tour.idea2_title": "Decide quando",
	"tour.idea3": "Se algo não se acende, o motivo aparece logo ao lado.",
	"tour.idea3_title": "Sempre um motivo",
	"tour.later": "Mais tarde",
	"tour.long": "Visita detalhada (14 passos)",
	"tour.s_archive": "Os grupos arquivados nunca comutam nada e libertam os seus dispositivos para outros grupos.",
	"tour.s_archive_title": "O arquivo",
	"tour.s_automation": "Desative-o para colocar o grupo em pausa. Os comandos diretos continuam a funcionar.",
	"tour.s_automation_title": "Modo automático de um grupo",
	"tour.s_dashboard": "Para as outras pessoas da casa, basta um painel normal com os interruptores dos grupos e o estado – sem direitos de administrador.",
	"tour.s_dashboard_title": "Painéis",
	"tour.s_editor": "Na secção «Quando», defina uma cor e uma luminosidade fixas ou uma variação gradual para cada luz numa janela horária.",
	"tour.s_editor_title": "O editor de grupos",
	"tour.s_groups": "Ative ou desative aqui o modo automático de cada grupo. Toque no nome para editar o grupo.",
	"tour.s_groups_title": "Grupos",
	"tour.s_help": "Volte a abrir a introdução a qualquer momento com este botão.",
	"tour.s_help_title": "Ajuda",
	"tour.s_history": "Tudo o que os grupos decidiram, incluindo comutações ignoradas.",
	"tour.s_history_title": "Histórico",
	"tour.s_manual": "Se alguém ligar ou desligar um dispositivo manualmente, esse estado é respeitado até à próxima comutação prevista para esse dispositivo.",
	"tour.s_manual_title": "Funcionamento manual",
	"tour.s_names": "Dê a cada tomada um nome temporário, como “Estrelas da janela”. No editor, pode repor os nomes por grupo.",
	"tour.s_names_title": "Nomes de decoração",
	"tour.s_overview": "Veja uma programação por grupo e os avisos mais importantes.",
	"tour.s_overview_title": "A visão geral",
	"tour.s_search": "Encontre um dispositivo e veja a que grupo pertence.",
	"tour.s_search_title": "Procurar",
	"tour.s_season": "No fim do Natal, termine a época: o modo automático entra em pausa e os nomes de decoração são eliminados. No próximo ano, inicie-a de novo.",
	"tour.s_season_title": "Terminar e iniciar uma época",
	"tour.s_statusline": "As notificações informam-no, por exemplo, sobre quais os dispositivos que estão inacessíveis.",
	"tour.s_statusline_title": "A linha de estado",
	"tour.s_temporary": "Este interruptor liga ou desliga o grupo durante algum tempo ou até uma hora específica. Depois, volta o plano. Se o modo automático estiver desativado, apenas liga e desliga.",
	"tour.s_temporary_title": "Ligar ou desligar temporariamente",
	"tour.s_timebar": "A barra mostra quando o grupo deve estar ligado.",
	"tour.s_timebar_title": "A barra de 24 horas",
	"tour.short": "Visita rápida (5 passos)",
	"tour.step": "Passo {n} de {total}",
	"tour.title": "Introdução",
	"winskip.other": "outro motivo",
	"winskip.out_of_season": "fora de época",
	"winskip.sun_event_missing": "o evento solar necessário não ocorre neste dia",
	"winskip.weekday": "não neste dia da semana",
	"winskip.window_empty": "o fim não é depois do início",
	"winskip.window_invalid": "os limites contradizem-se",
	"winskip.window_too_long": "a janela teria mais de 24 horas"
}, ji = /* @__PURE__ */ t({ default: () => Mi }), Mi = {
	"archive.auto_on": "Slå på automatiken direkt",
	"archive.blocked_note": "{n, plural, one {Lös # konflikt först.} other {Lös # konflikter först.}}",
	"archive.conflict_in": "{device} finns i {group}",
	"archive.conflict_via": "(genom {device})",
	"archive.conflicts_title": "{n, plural, one {Spärrad: # enhet finns redan i en aktiv grupp} other {Spärrad: # enheter finns redan i aktiva grupper}}",
	"archive.devices": "{n, plural, one {# enhet} other {# enheter}}",
	"archive.empty": "Arkivet är tomt.",
	"archive.keep": "Behåll",
	"archive.missing_title": "{n, plural, one {# enhet finns inte längre i Home Assistant} other {# enheter finns inte längre i Home Assistant}}",
	"archive.move_here": "Flytta hit",
	"archive.move_marked": "Flyttas hit vid återställningen (tas bort där utan att stängas av).",
	"archive.preview_none": "Inget växlar direkt.",
	"archive.preview_off": "Inget växlar – automatiken förblir avstängd tills du slår på den.",
	"archive.preview_title": "Växlar direkt:",
	"archive.remove": "Ta bort",
	"archive.remove_there": "Ta bort där",
	"archive.restore": "Återställ",
	"archive.restore_note": "Gamla pauser, manuella lägen och tillfälliga kommandon återupplivas aldrig.",
	"archive.restore_title": "Återställ {name}",
	"archive.since": "sedan {date}",
	"archive.title": "Arkiv ({n})",
	"archive.will_keep": "Stannar i gruppen och visas som saknad.",
	"archive.will_remove": "Tas bort efter återställningen.",
	"archive.will_replace": "Ersätts av {name} efter återställningen.",
	"chain.controlled": "Gruppen styrs (brytare, automatik, paus, säsong)",
	"chain.early_end": "Undergruppens tidiga slut har inte nåtts",
	"chain.exists": "Enheten finns i HA",
	"chain.manual": "Inget manuellt läge",
	"chain.on": "Annars på",
	"chain.presence": "Närvaron tillåter det",
	"chain.temporary": "Inget tillfälligt kommando",
	"chain.window": "Inom ett tidsfönster",
	"check.duplicate_id": "Ett ID används mer än en gång.",
	"check.early_end_later_than_group": "En undergrupp får inte sluta senare än gruppen.",
	"check.early_off_never_effective": "”Av tidigare” ligger aldrig inom ett tidsfönster och gäller därför aldrig.",
	"check.early_off_without_time": "”Av tidigare om någon är hemma” behöver en tid.",
	"check.end_before_start": "Säsongen slutar innan den börjar.",
	"check.group_archived": "Gruppen är arkiverad.",
	"check.invalid": "Ogiltig inställning.",
	"check.invalid_anchor": "Referensdatumet i säsongen är ogiltigt.",
	"check.invalid_day": "Den här månaden har inte den dagen (säsong).",
	"check.invalid_entity": "Bara brytare och lampor kan vara dekorenheter.",
	"check.invalid_id": "Ogiltigt grupp-id.",
	"check.invalid_interval": "Intervallet mellan växlingsstegen är ogiltigt (gäller både på och av).",
	"check.invalid_month": "Månaden i säsongen är ogiltig.",
	"check.invalid_time": "Ange tider utan tidszon.",
	"check.invalid_weekdays": "Välj minst en veckodag.",
	"check.light_profile_needs_light": "Ljusprofiler är endast tillgängliga för belysning.",
	"check.light_profile_unknown_member": "Ljusprofilen avser en okänd enhet.",
	"check.longer_than_a_year": "Säsongen är längre än ett år.",
	"check.member_conflict": "En enhet finns redan i en annan aktiv grupp.",
	"check.negative_jitter": "Den slumpmässiga avvikelsen får inte vara negativ.",
	"check.not_before_after_not_after": "”Inte före” ligger efter ”inte efter”.",
	"check.offset_too_large": "Dagförskjutningen i säsongen är för stor.",
	"check.other": "Ogiltig inställning.",
	"check.out_of_range": "Ett värde ligger utanför det tillåtna intervallet.",
	"check.own_entity": "Brytare från Decor Scheduler själv kan inte vara dekorenheter.",
	"check.presence_without_source": "Närvaroregeln behöver en källa.",
	"check.schema": "Ogiltig inmatning.",
	"check.stale_revision": "Konfigurationen har ändrats under tiden. Ladda om.",
	"check.unknown_subgroup": "En enhet hänvisar till en undergrupp som inte finns.",
	"check.unknown_window": "En undergrupp hänvisar till ett tidsfönster som inte finns.",
	"check.window_never_valid": "Tidsfönstret hoppas över varje dag (slutet ligger aldrig efter starten).",
	"common.back": "Tillbaka",
	"common.cancel": "Avbryt",
	"common.close": "Stäng",
	"common.loading": "Läser in\xA0…",
	"common.minus1": "1 mindre",
	"common.minus30s": "30 sekunder mindre",
	"common.minus5": "5 minuter mindre",
	"common.next": "Nästa",
	"common.plus1": "1 mer",
	"common.plus30s": "30 sekunder mer",
	"common.plus5": "5 minuter mer",
	"common.undo": "Ångra",
	"create.do": "Skapa grupp",
	"create.template": "Mall",
	"date.advent_1": "Första advent",
	"date.day": "Dag",
	"date.days": "dagar",
	"date.easter_sunday": "Påskdagen",
	"date.fixed": "Fast datum",
	"date.month": "Månad",
	"device.actions": "Åtgärder",
	"device.chain": "Beslutskedja nu",
	"device.clear": "Tillbaka till automatik",
	"device.control": "Styrning: {value}",
	"device.controlled": "gruppen styrs",
	"device.events": "Händelser {date}",
	"device.in_archive": "Bara i arkivet: {group}",
	"device.missing_hint": "Enheten finns inte längre i Home Assistant. Ersätt den med en ny (namn, undergrupp och position behålls) eller ta bort den.",
	"device.no_events": "Inga händelser den här dagen.",
	"device.open": "Öppna detaljer för {name}",
	"device.remove": "Ta bort från gruppen",
	"device.turn_off": "Stäng av nu",
	"device.turn_on": "Slå på nu",
	"device.unassigned": "Enheten finns inte i någon aktiv grupp.",
	"device.week": "Senaste 7 dagarna",
	"discard.leave": "Kassera",
	"discard.stay": "Fortsätt redigera",
	"discard.text": "Dina ändringar i gruppen är inte sparade än.",
	"discard.title": "Kassera ändringar?",
	"edge.clock": "Tid",
	"edge.not_after": "Inte efter",
	"edge.not_before": "Inte före",
	"edge.sunrise": "Soluppgång",
	"edge.sunset": "Solnedgång",
	"edge.time": "Klockslag",
	"editor.add": "Lägg till",
	"editor.add_devices": "Enheter",
	"editor.add_subgroup": "Undergrupp",
	"editor.add_window": "Tidsfönster",
	"editor.advanced": "Visa avancerade inställningar",
	"editor.already_here": "redan här",
	"editor.as_text": "Visa som text",
	"editor.clear_all": "Alla tillbaka till automatik",
	"editor.computed": "= {start}–{end} i dag",
	"editor.decor_name": "Dekornamn",
	"editor.device_missing": "finns inte i Home Assistant",
	"editor.devices": "Enheter ({n})",
	"editor.devices_n": "{n, plural, one {# enhet} other {# enheter}}",
	"editor.discard": "Kassera",
	"editor.early_at": "Vid en tid eller soltid",
	"editor.early_before_end": "Minuter före gruppens slut",
	"editor.early_end": "Slutar tidigare",
	"editor.early_none": "Nej",
	"editor.end": "Slut",
	"editor.end_next_day": "Slutar nästa dag",
	"editor.errors": "{n, plural, one {# problem} other {# problem}} – kan inte sparas än",
	"editor.help_devices": "Gruppens uttag och lampor. Dekornamn = tillfälligt namn för den här säsongen (namnet i Home Assistant behålls). En enhet kan bara finnas i en aktiv grupp – ”flytta hit” tar över den. ”Ersätt” byter ut ett trasigt uttag och behåller namn, undergrupp och position.",
	"editor.help_how": "Hur enheterna växlar i början och slutet av ett fönster: alla samtidigt, en i taget eller i slumpmässig ordning med pauser. Bra vid svagt trådlöst nätverk.",
	"editor.help_of": "Hjälp: {name}",
	"editor.help_presence": "Närvaro är valfritt: slå på bara när någon är hemma, eller stäng av tidigare när någon är hemma. Saknas närvarodata gäller bara schemat.",
	"editor.help_preview": "Vad gruppen gör i dag, i morgon eller de kommande 7 dagarna med de aktuella (även osparade) inställningarna.",
	"editor.help_subgroups": "Delar av gruppen med egna regler: välja bort fönster, stänga av tidigare, egen närvaro. Enheterna tilldelar du ovan under ”Enheter”. Planen slår aldrig på en undergrupp utanför gruppens fönster.",
	"editor.help_when": "Tidsfönster då dekoren lyser: fast tid eller soluppgång/solnedgång ± minuter, vid behov bara vissa veckodagar. Mallar ersätter alla fönster. Säsongen begränsar hela gruppen till ett datumintervall varje år.",
	"editor.how": "Hur",
	"editor.impact": "{n, plural, one {När du sparar stäms # enhet direkt av mot planen} other {När du sparar stäms # enheter direkt av mot planen}}",
	"editor.main_part": "Huvudgrupp",
	"editor.move_down": "Flytta ned",
	"editor.move_here": "Flytta hit",
	"editor.move_up": "Flytta upp",
	"editor.name": "Namn",
	"editor.names_reset": "Återställ dekornamn\xA0…",
	"editor.names_reset_do": "Radera namn",
	"editor.names_reset_text": "{n, plural, one {# namn raderas} other {# namn raderas}}. Inget växlas.",
	"editor.no_devices": "Inga enheter än",
	"editor.not_found": "Gruppen finns inte.",
	"editor.occasion": "Tillfälle",
	"editor.off": "Av",
	"editor.on": "På",
	"editor.presence": "Närvaro",
	"editor.presence_inherit": "Som gruppen",
	"editor.presence_none": "Ingen",
	"editor.presence_own": "Egen inställning",
	"editor.preview": "Förhandsvisning av dagen",
	"editor.preview_day_none": "Inget planerat.",
	"editor.preview_none": "Inget planerat i dag",
	"editor.preview_sticky": "I dag: på {on} · av {off}",
	"editor.preview_today": "I dag",
	"editor.preview_tomorrow": "I morgon",
	"editor.preview_week": "7 dagar",
	"editor.pv_off": "{what} av",
	"editor.pv_on": "{what} på",
	"editor.reload": "Ladda om",
	"editor.remote_changed": "Gruppen har ändrats någon annanstans. Dina ändringar är inte sparade än.",
	"editor.remove_device": "Ta bort {name}",
	"editor.remove_subgroup_of": "Ta bort undergruppen {name}",
	"editor.remove_window": "Ta bort fönster",
	"editor.save": "Spara",
	"editor.save_bar": "Spara",
	"editor.season": "Bara under en period av året",
	"editor.season_from": "Från (inklusive)",
	"editor.season_hint": "Upprepas varje år av sig själv.",
	"editor.season_on": "säsong",
	"editor.season_suggest": "Använd förslaget för det här tillfället",
	"editor.season_title": "Period på året",
	"editor.season_to": "Till (inklusive)",
	"editor.start": "Början",
	"editor.sub_assign": "Tilldela enheter",
	"editor.sub_assign_hint": "Inga enheter ännu. Tilldela dem ovan under ”Enheter”: välj undergrupp för varje enhet.",
	"editor.sub_auto_hint": "Av: automatiken växlar inte längre någon enhet i undergruppen, inte heller enligt huvudgruppens tider. Det går fortfarande att växla för hand.",
	"editor.sub_auto_now": "Gäller direkt, utan att spara.",
	"editor.sub_auto_on": "Slå på och av enheterna automatiskt",
	"editor.sub_auto_unsaved": "Tillgängligt när undergruppen har sparats.",
	"editor.sub_general": "Namn och enheter",
	"editor.sub_no_rules": "inga egna regler",
	"editor.sub_rules_hint": "Av: undergruppens egna regler (fönster, tidigare av, närvaro) ignoreras och enheterna växlar precis som huvudgruppen. Reglerna finns kvar sparade.",
	"editor.sub_rules_ignored": "Regler ignoreras",
	"editor.sub_rules_on": "Använd egna regler",
	"editor.sub_without": "utan {windows}",
	"editor.subgroup": "Undergrupp",
	"editor.subgroup_name": "Undergruppens namn",
	"editor.subgroup_presence": "Undergruppens närvaro",
	"editor.subgroup_unnamed": "Undergrupp",
	"editor.subgroup_windows": "Fönster som undergruppen använder",
	"editor.subgroups": "Undergrupper ({n})",
	"editor.subgroups_empty_short": "Inga – allt växlar tillsammans",
	"editor.subgroups_explain": "Undergrupper växlar med gruppen och kan bara begränsa – till exempel sluta tidigare eller ha egen närvaro.",
	"editor.templates": "Mallar",
	"editor.unnamed": "Namnlös grupp",
	"editor.unsaved": "Osparade ändringar",
	"editor.weekdays": "Veckodagar",
	"editor.when": "När",
	"editor.when_none": "Inget tidsfönster än",
	"editor.window_name": "Fönstrets namn",
	"editor.window_skipped": "Fönstret hoppas över i dag ({reason})",
	"editor.window_unnamed": "Fönster",
	"error.device_conflict": "En enhet finns redan i en annan aktiv grupp.",
	"error.duration_or_until": "Ange exakt ett: varaktighet eller tid.",
	"error.entity_required": "Välj en enhet.",
	"error.error": "Något gick fel.",
	"error.group_archived": "En arkiverad grupp kan inte redigeras. Återställ den först.",
	"error.group_or_config": "Internt fel: grupp eller utkast saknas.",
	"error.invalid_config": "Inställningarna är ogiltiga.",
	"error.invalid_group": "Gruppen är ogiltig.",
	"error.no_dawn": "Det blir ingen gryning i dag (soluppgång + 30 min): ingen soluppgång.",
	"error.not_loaded": "Decor Scheduler är inte inläst.",
	"error.revision_required": "Internt fel: version saknas. Ladda om.",
	"error.same_group": "Enheten finns redan i den här gruppen.",
	"error.stale_revision": "Det här har ändrats under tiden. Ladda om och försök igen.",
	"error.unauthorized": "Bara administratörer får göra detta.",
	"error.unknown_group": "Gruppen finns inte längre. Ladda om.",
	"error.unknown_history": "Det sparade läget finns inte längre.",
	"error.unknown_member": "Enheten ingår inte längre i gruppen. Ladda om.",
	"error.unknown_subgroup": "Undergruppen finns inte längre. Ladda om.",
	"error.unknown_template": "Mallen finns inte längre.",
	"error.until_in_past": "Tiden har redan passerat.",
	"exec.failed": "misslyckades",
	"exec.pending": "väntar på bekräftelse",
	"exec.unavailable": "inte nåbar",
	"group.archive": "Arkivera",
	"group.automation": "Automatik",
	"group.automation_of": "Automatik för {name}",
	"group.automation_off": "av",
	"group.automation_on": "på",
	"group.automation_paused": "pausad",
	"group.by_hand": "slå på eller av för hand",
	"group.copy_name": "{name} (kopia)",
	"group.count_on": "{on} av {total} på",
	"group.delete": "Radera",
	"group.duplicate": "Duplicera",
	"group.manual_of": "Slå på eller av {name} för hand",
	"group.more": "Fler åtgärder för {name}",
	"group.next": "Nästa växling: {when}",
	"group.next_none": "Ingen växling planerad",
	"group.now": "{state, select, on {På nu} other {Av nu}}",
	"group.open": "Öppna gruppen {name}",
	"group.save_template": "Spara som mall",
	"group.unreachable": "{n} inte nåbara",
	"groups.count": "{n, plural, one {# grupp} other {# grupper}}",
	"groups.new": "Grupp",
	"groups.subtitle": "{groups, plural, one {# aktiv grupp} other {# aktiva grupper}} · {occasions, plural, one {# tillfälle} other {# tillfällen}}",
	"hist.action.baseline": "utgångsläge",
	"hist.action.config_apply": "konfiguration tillämpad",
	"hist.action.entity_renamed": "enhet omdöpt i Home Assistant",
	"hist.action.group_archive": "grupp arkiverad",
	"hist.action.group_create": "grupp skapad",
	"hist.action.group_delete": "grupp raderad",
	"hist.action.group_duplicate": "grupp duplicerad",
	"hist.action.group_restore": "grupp återställd",
	"hist.action.group_update": "grupp redigerad",
	"hist.action.member_add": "enhet tillagd",
	"hist.action.member_move": "enhet flyttad",
	"hist.action.member_remove": "enhet borttagen",
	"hist.action.member_reorder": "ordning ändrad",
	"hist.action.member_replace": "enhet ersatt",
	"hist.action.member_set": "enhet redigerad",
	"hist.action.names_reset": "dekornamn återställda",
	"hist.action.other": "ändring",
	"hist.action.restore": "tidigare läge återställt",
	"hist.action.season_end": "säsong avslutad",
	"hist.action.season_start": "säsong startad",
	"hist.action.settings": "inställningar ändrade",
	"hist.back_online": "Enheten nåbar igen",
	"hist.command": "Växlad: {state, select, on {på} off {av} other {?}} ({reason})",
	"hist.config": "Konfiguration ändrad: {action}",
	"hist.debounce": "Enheten rapporterar {state, select, on {på} off {av} other {en ändring}} – väntar en stund för att se om det håller i sig",
	"hist.external_ignored": "Växling utifrån ignorerad, gruppen styrs inte ({source, select, user {användare} automation {automatisering} other {på enheten eller utanför HA}})",
	"hist.failed": "{state, select, on {Påslag} off {Avstängning} other {Växling}} misslyckades",
	"hist.ha_start": "Home Assistant startade",
	"hist.ha_stop": "Home Assistant stoppades",
	"hist.history_gap_offline": "Home Assistant var avstängt – missade växlingar tas igen",
	"hist.history_gap_unknown": "Home Assistant avslutades oväntat – avbrottstid okänd, missade växlingar tas igen",
	"hist.manual_detected": "{state, select, on {Påslagen} off {Avstängd} other {Växlad}} utifrån ({source, select, user {av en användare} automation {av en automatisering} other {på enheten eller utanför Home Assistant}}) – manuellt läge",
	"hist.member_conflict": "Enhet i två grupper",
	"hist.not_reached": "Enheten kan inte nås ({reason})",
	"hist.offline": "Inte nåbar vid {state, select, on {påslag} off {avstängning} other {växling}} ({reason})",
	"hist.ov.absence_began": "ingen hemma längre",
	"hist.ov.dawn": "gryning (+ 30 min)",
	"hist.ov.early_off_time": "av tidigare",
	"hist.ov.max_48h": "efter 48 timmar",
	"hist.ov.switch_point": "nästa växlingspunkt",
	"hist.override_dropped": "Manuellt läge kasserat, gruppen styrs inte",
	"hist.override_ended": "Manuellt läge avslutat ({reason})",
	"hist.override_ended_plain": "Manuellt läge avslutat",
	"hist.override_expired_offline": "Manuellt läge upphörde medan enheten var offline",
	"hist.pause_ended": "Paus avslutad",
	"hist.presence.absent": "ingen hemma",
	"hist.presence.present": "någon hemma",
	"hist.presence.unknown": "inga data",
	"hist.presence_changed": "Närvaro: {from} → {to}",
	"hist.reason.added": "ny i gruppen",
	"hist.reason.automation_on": "automatik påslagen",
	"hist.reason.back_online": "enheten tillbaka",
	"hist.reason.clear_override": "tillbaka till automatik",
	"hist.reason.config_saved": "inställningar sparade",
	"hist.reason.dawn": "gryning (+ 30 min)",
	"hist.reason.direct": "direkt kommando",
	"hist.reason.early_off_time": "av tidigare",
	"hist.reason.echo_correction": "korrigering efter återkoppling",
	"hist.reason.other": "annan orsak",
	"hist.reason.pause_ended": "paus avslutad",
	"hist.reason.plan": "schema",
	"hist.reason.presence": "närvaro",
	"hist.reason.reconcile": "avstämning mot planen",
	"hist.reason.release": "frigörande",
	"hist.reason.restored": "grupp återställd",
	"hist.reason.retry": "nytt försök",
	"hist.reason.retry_dropped": "nytt försök avbrutet",
	"hist.reason.season_end": "säsong avslutad",
	"hist.reason.temporary": "tillfälligt kommando",
	"hist.reason.temporary_ended": "”Tillfälligt” avslutat",
	"hist.reason.temporary_restore": "läge före ”Tillfälligt”",
	"hist.release": "Frigjord",
	"hist.skip.away": "ingen hemma",
	"hist.skip.early_end": "undergruppen slutar tidigare",
	"hist.skip.early_off_present": "av tidigare eftersom någon är hemma",
	"hist.skip.manual": "manuellt läge",
	"hist.skip.missing": "enhet saknas",
	"hist.skip.not_controlled": "gruppen styrs inte just nu",
	"hist.skip.not_today": "inget tidsfönster i dag",
	"hist.skip.on_schedule": "redan enligt schemat",
	"hist.skip.other": "annan orsak",
	"hist.skip.retry_obsolete": "nytt försök inaktuellt",
	"hist.skip.schedule": "schemat säger annat",
	"hist.skip.send_obsolete": "inaktuellt före sändning",
	"hist.skip.temporary": "”Tillfälligt” har företräde",
	"hist.skip.window_excluded": "tidsfönstret gäller inte i dag",
	"hist.skipped": "{what, select, on {Påslag} off {Avstängning} other {Kommando}} överhoppat – {reason}",
	"hist.temporary_dropped_offline": "Tillfälligt kommando slopades eftersom enheten var offline",
	"hist.temporary_ended": "Tillfälligt kommando avslutat",
	"hist.unavailable": "Enheten inte nåbar",
	"hist.waiting_stagger": "Väntar på sin tur i ordningen",
	"history.all_groups": "Alla grupper",
	"history.config_only": "Bara konfigurationsändringar",
	"history.empty": "Inget registrerat än.",
	"history.filter": "Filtrera",
	"history.group": "Grupp",
	"history.only_deviations": "Bara avvikelser och problem",
	"history.unknown_user": "okänd",
	"legend.now": "nu {time}",
	"legend.soll": "planerat på",
	"light_profile.add": "Lägg till belysning…",
	"light_profile.add_point": "Lägg till punkt",
	"light_profile.both": "Färg och ljusstyrka",
	"light_profile.brightness": "Endast ljusstyrka",
	"light_profile.brightness_pct": "Ljusstyrka (%)",
	"light_profile.color_only": "Endast färg",
	"light_profile.controls": "Värden att styra",
	"light_profile.fixed": "Fast värde",
	"light_profile.help": "Utan en ljusprofil tänds och släcks lamporna bara. Med en profil ändras bara de värden du väljer. En punkt anger ett fast värde. Flera punkter ger en gradvis förändring som uppdateras varje minut.",
	"light_profile.none": "Endast på/av",
	"light_profile.point": "{percent} % av tidsfönstret",
	"light_profile.remove": "Ta bort ljusprofilen för {name}",
	"light_profile.remove_point": "Ta bort punkt: {point}",
	"light_profile.rgb": "Färg",
	"light_profile.title": "Ljusprofiler",
	"master.pause": "Pausa alla",
	"master.pause_text": "Så länge huvudbrytaren är av växlas inget automatiskt. Direkta kommandon fungerar ändå. Grupperna behåller sina inställningar.",
	"master.paused": "pausad",
	"master.resume": "Återuppta",
	"master.resume_text": "De styrda gruppernas enhetslägen anpassas direkt efter respektive plan.",
	"master.running": "igång",
	"master.title": "Automatik (alla grupper)",
	"names.none": "Inga namn att radera i det här urvalet.",
	"names.reset_subgroup": "Återställ undergruppens namn\xA0…",
	"names.scope": "Vilka namn?",
	"names.scope_group": "Hela gruppen",
	"names.scope_main": "Bara huvudgruppen (utan undergrupper)",
	"names.scope_member": "En enskild enhet",
	"names.scope_subgroup": "Undergrupp {name}",
	"nav.groups": "Grupper",
	"nav.history": "Historik",
	"nav.overview": "Översikt",
	"nav.search": "Sök",
	"notice.conflict": "{device} finns i två aktiva grupper.",
	"notice.count": "{n, plural, one {# notis} other {# notiser}}",
	"notice.failed": "Växling av {device} misslyckades efter flera försök.",
	"notice.manual": "{device} växlades på enheten eller utanför Home Assistant.",
	"notice.manual_automation": "{device} växlades av en annan automatisering.",
	"notice.missing": "{device} finns inte längre i Home Assistant (grupp {group}).",
	"notice.more": "{n, plural, one {# till} other {# till}}",
	"notice.none": "Inget att rapportera.",
	"notice.offline": "{device} är inte nåbar – slås på när den är tillbaka.",
	"notice.source": "En närvarokälla är inte nåbar ({device}).",
	"notice.title": "Notiser",
	"occasion.fasching": "Karneval",
	"occasion.feier": "Fest",
	"occasion.fruehling": "Vår",
	"occasion.ganzjaehrig": "Hela året",
	"occasion.halloween": "Halloween",
	"occasion.herbst": "Höst",
	"occasion.ostern": "Påsk",
	"occasion.sommer": "Sommar",
	"occasion.sonstiges": "Övrigt",
	"occasion.weihnachten": "Jul",
	"occasion.winter": "Vinter",
	"overview.day_choice": "Välj dag",
	"overview.device_note": "{device}: {note}",
	"overview.empty_text": "Skapa en grupp för dina dekoruttag och -lampor, bestäm när de ska lysa, så sköter gruppen resten.",
	"overview.empty_title": "Ingen dekorgrupp än",
	"overview.group_plan": "Schema för {name} den {day}",
	"overview.hold": "{reason, select, master_off {Automatiken är av för alla grupper} paused_until {Automatiken är pausad till {until}} off_season {Utanför säsongen} subgroup_paused {Automatiken är av för undergruppen} other {Automatiken är av}}. Här går det bara att slå på eller av, utan sluttid.",
	"overview.master_off": "Automatiken är pausad: inget växlas automatiskt.",
	"overview.no_devices": "Inga enheter i gruppen än.",
	"overview.offline": "{device} är offline.",
	"overview.only_noteworthy": "Bara det som sticker ut",
	"overview.part_manual": "Växlat för hand.",
	"overview.pick_day": "Välj datum",
	"overview.plan_loading": "Laddar schema…",
	"overview.plan_retry": "Det gick inte att ladda schemat – försök igen",
	"overview.presence_effect": "Närvaroregeln påverkar vad som slås på och av den dagen.",
	"overview.presence_future": "Närvaro kan ändra när enheter slås på och av. Det är ännu inte känt hur den påverkar den dagen.",
	"overview.presence_no_effect": "Hittills har ingen effekt av närvaroregeln noterats för den dagen.",
	"overview.presence_off": "{time} · {device}: Avstängningskommando på grund av närvaroregeln.",
	"overview.presence_on": "{time} · {device}: Påslagskommando på grund av närvaroregeln.",
	"overview.presence_skipped": "{time} · {device}: En schemalagd åtgärd hoppades över på grund av närvaroregeln.",
	"overview.sub_past": "{date} · tillbakablick",
	"overview.sub_plan": "{date} · bara plan",
	"overview.sub_today": "{date} · i dag",
	"overview.temp_all": "Tillfälligt {state, select, on {på} other {av}}: automatiken åsidosatt till {until}.",
	"overview.temp_part": "{name} tillfälligt {state, select, on {på} other {av}}: automatiken åsidosatt till {until}.",
	"overview.temp_some": "{n, plural, one {# enhet} other {# enheter}} tillfälligt {state, select, on {på} other {av}}: automatiken åsidosatt för {n, plural, one {den} other {dem}} till {until}.",
	"overview.today": "I dag",
	"overview.tomorrow": "I morgon",
	"overview.yesterday": "I går",
	"panel.admin_only": "Bara administratörer kan använda Decor Scheduler.",
	"panel.error": "Det gick inte att läsa in data.",
	"panel.menu": "Öppna sidofältet",
	"panel.retry": "Försök igen",
	"panel.title": "Dekor",
	"pattern.and": "och",
	"pattern.between": "mellan",
	"pattern.fixed": "Fast",
	"pattern.interval": "Intervall",
	"pattern.jitter": "Slumpmässig förskjutning av starttiden ±",
	"pattern.like_on": "som vid på",
	"pattern.off_like_on": "Stäng av på samma sätt som på",
	"pattern.random": "Slumpmässig ordning",
	"pattern.random_interval": "Slumpmässigt",
	"pattern.reverse": "Omvänd ordning vid avstängning",
	"pattern.sequential": "En i taget",
	"pattern.simultaneous": "Alla samtidigt",
	"presence.absent_after": "Borta om inget upptäcks under",
	"presence.add_helper": "Hjälpare",
	"presence.add_motion": "Rörelse-/närvarosensor",
	"presence.add_tracker": "Person / spårare",
	"presence.bedroom_hint": "Vanliga rörelsesensorer ser inte den som sover – använd en person från Home Assistant eller en mmWave-närvarosensor i sovrum.",
	"presence.change": "Välj entitet: {name}",
	"presence.choose": "Välj\xA0…",
	"presence.early_off_at": "Tid för av tidigare",
	"presence.early_off_when_present": "Av tidigare om någon är hemma",
	"presence.early_off_when_present_hint": "Från den valda tiden: någon hemma → av; ingen hemma → förblir på till det vanliga slutet.",
	"presence.kind_helper": "Hjälpare",
	"presence.kind_motion": "Rörelse-/närvarosensor",
	"presence.kind_tracker": "Person / spårare",
	"presence.more": "{n, plural, one {# träff till} other {# träffar till}}: begränsa sökningen.",
	"presence.need_source": "Lägg till minst en källa, annars går det inte att spara.",
	"presence.none": "Spelar ingen roll",
	"presence.none_hint": "Bara schemat räknas.",
	"presence.none_summary": "Spelar ingen roll",
	"presence.only_when_present": "Bara när någon är hemma",
	"presence.only_when_present_hint": "Ingen hemma → av; någon kommer tillbaka → på igen.",
	"presence.present_when": "Räknas som hemma när",
	"presence.remove_source_of": "Ta bort källan {name}",
	"presence.rule": "Regel",
	"presence.search": "Sök på namn eller entitet",
	"presence.sources": "Källor (en räcker)",
	"presence.tracker_note": "Räknas som borta efter minst 10\xA0min hemifrån.",
	"presence.when_off": "den är av",
	"presence.when_on": "den är på",
	"reason.away": "Av – ingen hemma (fönster till {until})",
	"reason.early_end": "Av – undergruppen slutar tidigare (till {until})",
	"reason.early_off_present": "Av – någon hemma efter tiden för av tidigare (fönster till {until})",
	"reason.manual": "{state, select, on {På} off {Av} other {–}} – {source, select, user {växlad för hand (i Home Assistant)} automation {växlad av en automatisering (räknas som manuellt läge)} other {växlad på enheten eller utanför Home Assistant}} sedan {since}, gäller till {until}",
	"reason.missing": "Saknas – {entity} finns inte längre i Home Assistant",
	"reason.not_controlled.master_off": "Styrs inte – huvudbrytaren är av (automatiken pausad för alla grupper)",
	"reason.not_controlled.off_season": "Styrs inte – utanför säsongen (nästa start {until})",
	"reason.not_controlled.paused": "Styrs inte – gruppens automatik är pausad",
	"reason.not_controlled.paused_until": "Styrs inte – pausad till {until}",
	"reason.not_controlled.subgroup_paused": "Styrs inte – undergruppens automatik är pausad",
	"reason.not_today": "Av – inget tidsfönster i dag",
	"reason.on_schedule": "På – tidsfönster till {until}",
	"reason.presence_unclear": "närvaro oklar – schemat gäller",
	"reason.schedule": "Av – utanför tidsfönstren",
	"reason.temporary": "{state, select, on {På} off {Av} other {–}} – tillfälligt till {until}",
	"reason.unknown": "Okänd orsak ({code})",
	"reason.window_excluded": "Av – undergruppen använder inte det här tidsfönstret",
	"release.archive_mode": "Med eller utan enheter",
	"release.do_archive": "Arkivera",
	"release.do_delete": "Radera",
	"release.do_remove-member": "Ta bort",
	"release.res_already_off": "var redan av",
	"release.res_not_reached": "kan inte nås",
	"release.res_sent": "avstängning bekräftad",
	"release.result": "Resultat per enhet",
	"release.text_archive": "Gruppen {name} slutar växla och frigör sina enheter.",
	"release.text_delete": "Gruppen {name} raderas permanent.",
	"release.text_remove-member": "{name} frigörs från gruppen.",
	"release.title_archive": "Arkivera {name}",
	"release.title_delete": "Radera {name}",
	"release.title_remove-member": "Ta bort {name}",
	"release.turn_off": "Stäng av enheterna nu",
	"release.turn_off_hint": "Ett enda kommando till de nåbara enheterna; inget görs om senare.",
	"release.with_devices": "Med enheter",
	"release.with_devices_hint": "Enhetslistan och dekornamnen sparas.",
	"release.without_devices": "Utan enheter",
	"release.without_devices_hint": "Bara inställningarna finns kvar.",
	"replace.btn": "Ersätt\xA0…",
	"replace.btn_of": "Ersätt {name}",
	"replace.busy": "Finns redan i en aktiv grupp – ta bort den där först.",
	"replace.do": "Ersätt med den här",
	"replace.hint": "Den nya enheten tar över dekornamn, undergrupp och position. Den får inte finnas i en annan aktiv grupp.",
	"replace.self": "Nuvarande enhet",
	"replace.title": "Ersätt {name}",
	"search.active": "Aktiv grupp",
	"search.also_archive": "Även i arkivet: {group}",
	"search.archive": "Bara i arkivet",
	"search.assign_text": "Vilken grupp ska {device} gå med i?",
	"search.blocked_by_groups": "Spärrad: en medlem i den här HA-gruppen finns i en annan grupp.",
	"search.free": "Inte tilldelad",
	"search.hint": "Dekornamn, namn i Home Assistant, områden – även tidigare.",
	"search.none": "Inget hittades.",
	"search.only_archive": "Bara i arkivet: {group}",
	"search.placeholder": "Sök enheter",
	"search.short": "Sök enhet",
	"search.title": "Hitta en enhet",
	"search.to_group": "Till grupp\xA0…",
	"season.devices_on": "{n, plural, one {# enhet är på} other {# enheter är på}}",
	"season.end": "Avsluta säsong",
	"season.end_effect": "Pausar automatiken och raderar dekornamnen i de valda grupperna.",
	"season.end_title": "Avsluta säsong: {occasion}",
	"season.has_own_season": "Har en egen säsong och vilar ändå av sig själv från {date}; att avsluta stänger av automatiken, så den startar inte av sig själv nästa år.",
	"season.none": "Inga matchande grupper.",
	"season.paused_hold": "Pausade grupper behåller sina enheter reserverade. Arkivera gruppen för att frigöra dem.",
	"season.start": "Starta säsong",
	"season.start_effect": "Slår på automatiken igen och anpassar enheternas lägen efter planen. Fyll sedan i dekornamnen.",
	"season.start_title": "Starta säsong: {occasion}",
	"settings.changes": "{n, plural, one {# ändring} other {# ändringar}}",
	"settings.dawn": "Gryningsregel",
	"settings.dawn_hint": "Enheter som slagits på för hand utanför alla fönster stängs av vid soluppgång + 30\xA0min.",
	"settings.docs": "Dokumentation",
	"settings.echo": "Ekofönster",
	"settings.echo_hint": "Så länge efter ett eget kommando räknas ett matchande svar från enheten som bekräftelse och inte som manuell växling. Öka värdet för långsamma enheter.",
	"settings.group_removed": "raderad grupp",
	"settings.history_days": "Historik (dagar)",
	"settings.history_days_hint": "Så länge sparas växlingar och ändringar i historiken. Äldre poster tas bort.",
	"settings.no_changes": "ingen ändring",
	"settings.restore": "Återställ det här läget",
	"settings.restore_affects": "Växlar direkt: {devices}",
	"settings.restore_affects_none": "Ingen enhet växlar direkt.",
	"settings.restore_errors": "Det här läget kan inte återställas:",
	"settings.restore_removes": "Grupper som tas bort:",
	"settings.restore_runtime": "Pauser, manuellt läge och tillfälliga kommandon återställs aldrig.",
	"settings.restore_skipped": "Överhoppade (arkiverade – återställ via arkivet):",
	"settings.restore_stale": "Konfigurationen ändrades under tiden – förhandsvisningen uppdaterad.",
	"settings.restore_text": "Återställ läget från {time}: {summary}",
	"settings.settle": "Väntetid efter start",
	"settings.settle_hint": "Väntetid efter en omstart av Home Assistant så att alla enheter hinner rapportera. Därefter stämmer automatiken av mot planen.",
	"settings.state_off": "av",
	"settings.state_on": "på",
	"settings.title": "Inställningar",
	"settings.tour": "Introduktion och rundtur",
	"settings.undo": "Ångra ändringar",
	"settings.undo_empty": "Inga tidigare lägen.",
	"status.away": "Av – ingen hemma",
	"status.early_off": "Av tidigare – någon hemma",
	"status.manual_off": "Manuellt (av)",
	"status.manual_on": "Manuellt (på)",
	"status.no_devices": "Inga enheter",
	"status.not_today": "Inget fönster i dag",
	"status.off_schedule": "Av",
	"status.off_season": "Utanför säsongen",
	"status.on_schedule": "På",
	"status.partly_manual": "Delvis manuellt",
	"status.paused": "Pausad",
	"status.problem": "Problem",
	"status.switching": "Växlar",
	"status.temporary": "Tillfälligt",
	"template.all_night": "Hela natten",
	"template.apply": "Använd mall",
	"template.ask_text": "{n, plural, one {Fönstren ersätts. Den här undergruppsinställningen gäller inte längre:} other {Fönstren ersätts. Dessa # undergruppsinställningar gäller inte längre:}}",
	"template.ask_title": "Använda mallen {name}?",
	"template.ask_undo": "Du kan ångra detta tills du sparar.",
	"template.custom": "Egen",
	"template.early_before": "{n}\xA0min före gruppens slut",
	"template.evening": "Kvällar",
	"template.loss_early": "{subgroup}: slutar tidigare i fönstret {window} ({what})",
	"template.loss_excluded": "{subgroup}: fönstret {window} var bortvalt",
	"template.morning_evening": "Morgon och kväll",
	"timed.custom": "Annat\xA0…",
	"timed.date": "Datum",
	"timed.do_temporary": "Ställ in",
	"timed.ends_at": "Slutar {when}",
	"timed.for": "Under",
	"timed.off": "Av",
	"timed.on": "På",
	"timed.problem_duration_invalid": "Välj en varaktighet.",
	"timed.problem_too_far": "Det ligger för långt fram.",
	"timed.problem_until_in_past": "Tidpunkten har redan passerat.",
	"timed.problem_until_missing": "Välj datum och tid.",
	"timed.state": "Läge",
	"timed.temporary_btn": "Tillfälligt på/av\xA0…",
	"timed.temporary_note": "Därefter gäller planen igen (eller det tidigare läget om gruppen inte styrs). Växlar någon enheten för hand upphör det för den enheten.",
	"timed.temporary_title": "Tillfälligt: {name}",
	"timed.time": "Tid",
	"timed.until": "Eller till en tidpunkt",
	"timed.until_pick": "Till datum och tid",
	"toast.added": "Enhet tillagd",
	"toast.archived": "Grupp arkiverad",
	"toast.cleared": "Tillbaka till automatik",
	"toast.created": "Grupp skapad",
	"toast.deleted": "Grupp raderad",
	"toast.device_added_draft": "Tillagd – spara för att tillämpa",
	"toast.duplicated": "Grupp duplicerad",
	"toast.master_off": "Automatik pausad",
	"toast.master_on": "Automatik återupptagen",
	"toast.moved": "Enhet flyttad",
	"toast.names_reset": "Dekornamn raderade",
	"toast.removed": "Enhet borttagen",
	"toast.replaced": "Enhet ersatt",
	"toast.restored": "Grupp återställd",
	"toast.restored_config": "Läge återställt",
	"toast.saved": "Sparat",
	"toast.season_ended": "Säsong avslutad",
	"toast.season_started": "Säsong startad",
	"toast.switched_off": "Avstängd",
	"toast.switched_on": "Påslagen",
	"toast.template_applied": "Mall tillämpad – fönstren har ersatts.",
	"toast.template_saved": "Mall sparad",
	"toast.temporary": "Tillfälligt kommando inställt",
	"tour.choose": "Vill du ha en rundtur?",
	"tour.demo_banner": "Demoläge – inget sparas, inget växlas",
	"tour.demo_note": "Demoläge: inget ändrades.",
	"tour.done": "Klart",
	"tour.end": "Avsluta",
	"tour.idea1": "Dekor kommer och går, dina inställningar finns kvar.",
	"tour.idea1_title": "Dekor kommer och går",
	"tour.idea2": "Du bestämmer när vilken dekor lyser – gruppen sköter resten, även efter en omstart eller ett radioavbrott.",
	"tour.idea2_title": "Du bestämmer när",
	"tour.idea3": "Om något inte lyser står det direkt bredvid varför.",
	"tour.idea3_title": "Alltid en orsak",
	"tour.later": "Senare",
	"tour.long": "Utförlig rundtur (14 steg)",
	"tour.s_archive": "Arkiverade grupper växlar aldrig och frigör sina enheter.",
	"tour.s_archive_title": "Arkivet",
	"tour.s_automation": "Stäng av den för att pausa gruppen. Direkta kommandon fungerar ändå.",
	"tour.s_automation_title": "En grupps automatik",
	"tour.s_dashboard": "För andra i hushållet räcker en vanlig kontrollpanel med gruppbrytarna och status – inga administratörsrättigheter behövs.",
	"tour.s_dashboard_title": "Kontrollpaneler",
	"tour.s_editor": "Under ”När” ställer du in en fast färg och ljusstyrka eller en gradvis förändring för varje lampa inom ett tidsfönster.",
	"tour.s_editor_title": "Gruppredigeraren",
	"tour.s_groups": "Här slår du på eller av automatiken för varje grupp. Tryck på namnet för att redigera gruppen.",
	"tour.s_groups_title": "Grupper",
	"tour.s_help": "Öppna introduktionen igen när som helst med den här knappen.",
	"tour.s_help_title": "Hjälp",
	"tour.s_history": "Allt grupperna har bestämt, även överhoppade växlingar.",
	"tour.s_history_title": "Historik",
	"tour.s_manual": "Om någon växlar en enhet för hand behålls det läget till enhetens nästa schemalagda växling.",
	"tour.s_manual_title": "Manuellt läge",
	"tour.s_names": "Ge varje uttag ett tillfälligt namn, till exempel ”Fönsterstjärnor”. I redigeraren kan de återställas per grupp.",
	"tour.s_names_title": "Dekornamn",
	"tour.s_overview": "Se ett schema per grupp och de viktigaste meddelandena.",
	"tour.s_overview_title": "Översikten",
	"tour.s_search": "Hitta en enhet och se var den hör hemma.",
	"tour.s_search_title": "Sök",
	"tour.s_season": "När julen är slut avslutar du säsongen: automatiken pausas och dekornamnen raderas. Nästa år startar du den igen.",
	"tour.s_season_title": "Avsluta och starta säsong",
	"tour.s_statusline": "Meddelanden informerar dig till exempel om vilka enheter som inte går att nå.",
	"tour.s_statusline_title": "Statusraden",
	"tour.s_temporary": "Den här brytaren slår på eller av gruppen en stund eller till en viss tid. Sedan gäller planen igen. Om automatiken är av slår den bara på och av.",
	"tour.s_temporary_title": "Tillfälligt på eller av",
	"tour.s_timebar": "Stapeln visar när gruppen ska vara på enligt schemat.",
	"tour.s_timebar_title": "24-timmarsstapeln",
	"tour.short": "Kort rundtur (5 steg)",
	"tour.step": "Steg {n} av {total}",
	"tour.title": "Introduktion",
	"winskip.other": "annan orsak",
	"winskip.out_of_season": "utanför säsongen",
	"winskip.sun_event_missing": "den solhändelse som behövs inträffar inte den här dagen",
	"winskip.weekday": "inte den här veckodagen",
	"winskip.window_empty": "slutet ligger inte efter starten",
	"winskip.window_invalid": "gränserna motsäger varandra",
	"winskip.window_too_long": "fönstret skulle bli längre än 24 timmar"
}, Ni = /* @__PURE__ */ t({ default: () => Pi }), Pi = {
	"archive.auto_on": "立即启用自动模式",
	"archive.blocked_note": "{n, plural, other {请先解决#项冲突。}}",
	"archive.conflict_in": "{device}已在{group}中",
	"archive.conflict_via": "（通过{device}）",
	"archive.conflicts_title": "{n, plural, other {无法恢复：#台设备已在其他活动群组中}}",
	"archive.devices": "{n, plural, other {#台设备}}",
	"archive.empty": "归档为空。",
	"archive.keep": "保留",
	"archive.missing_title": "{n, plural, other {Home Assistant 中已找不到#台设备}}",
	"archive.move_here": "移至此处",
	"archive.move_marked": "恢复时移至此处（从原群组移除，但不关闭）。",
	"archive.preview_none": "没有设备会立即切换。",
	"archive.preview_off": "设备不会切换；自动模式保持关闭，直到手动启用。",
	"archive.preview_title": "立即切换：",
	"archive.remove": "移除",
	"archive.remove_there": "从原群组移除",
	"archive.restore": "恢复",
	"archive.restore_note": "不会恢复之前的暂停、手动模式或“临时开关”指令。",
	"archive.restore_title": "恢复{name}",
	"archive.since": "自{date}起",
	"archive.title": "归档（{n}）",
	"archive.will_keep": "保留在群组中，并标记为缺失。",
	"archive.will_remove": "恢复后移除。",
	"archive.will_replace": "恢复后替换为{name}。",
	"chain.controlled": "群组受控（开关、自动模式、暂停、装饰季）",
	"chain.early_end": "未到子群组的提前关闭时间",
	"chain.exists": "设备仍在 Home Assistant 中",
	"chain.manual": "未处于手动模式",
	"chain.on": "否则开启",
	"chain.presence": "在家条件允许",
	"chain.temporary": "无“临时开关”指令",
	"chain.window": "在时间段内",
	"check.duplicate_id": "存在重复的 ID。",
	"check.early_end_later_than_group": "子群组不能晚于所属群组结束。",
	"check.early_off_never_effective": "“提前关闭”的时间不在任何时间段内，因此不会生效。",
	"check.early_off_without_time": "“有人在家时提前关闭”需要指定时间。",
	"check.end_before_start": "装饰季的结束日期早于开始日期。",
	"check.group_archived": "群组已归档。",
	"check.invalid": "设置无效。",
	"check.invalid_anchor": "装饰季的基准日期无效。",
	"check.invalid_day": "该月份没有这一天（装饰季）。",
	"check.invalid_entity": "只有开关和灯光可用作装饰设备。",
	"check.invalid_id": "群组ID无效。",
	"check.invalid_interval": "开关步骤之间的间隔无效（开启和关闭均适用）。",
	"check.invalid_month": "装饰季的月份无效。",
	"check.invalid_time": "请输入不含时区的时间。",
	"check.invalid_weekdays": "请至少选择一周中的一天。",
	"check.light_profile_needs_light": "灯光配置文件仅适用于灯具。",
	"check.light_profile_unknown_member": "该灯光配置文件引用了未知设备。",
	"check.longer_than_a_year": "装饰季时长超过一年。",
	"check.member_conflict": "有设备已在其他活动群组中。",
	"check.negative_jitter": "随机偏移量不能为负。",
	"check.not_before_after_not_after": "“最早”晚于“最晚”。",
	"check.offset_too_large": "装饰季的天数偏移过大。",
	"check.other": "设置无效。",
	"check.out_of_range": "有数值超出允许范围。",
	"check.own_entity": "不能将 Decor Scheduler 自身的开关用作装饰设备。",
	"check.presence_without_source": "在家规则缺少数据源。",
	"check.schema": "输入无效。",
	"check.stale_revision": "配置已变更，请重新加载。",
	"check.unknown_subgroup": "有设备关联了不存在的子群组。",
	"check.unknown_window": "有子群组关联了不存在的时间段。",
	"check.window_never_valid": "此时间段每天都被跳过（结束始终不晚于开始）。",
	"common.back": "返回",
	"common.cancel": "取消",
	"common.close": "关闭",
	"common.loading": "正在加载…",
	"common.minus1": "减少1",
	"common.minus30s": "减少30秒",
	"common.minus5": "减少5分钟",
	"common.next": "下一步",
	"common.plus1": "增加1",
	"common.plus30s": "增加30秒",
	"common.plus5": "增加5分钟",
	"common.undo": "撤消",
	"create.do": "创建群组",
	"create.template": "模板",
	"date.advent_1": "降临节第一个星期日",
	"date.day": "日",
	"date.days": "天",
	"date.easter_sunday": "复活节",
	"date.fixed": "固定日期",
	"date.month": "月",
	"device.actions": "操作",
	"device.chain": "当前判定步骤",
	"device.clear": "恢复自动模式",
	"device.control": "控制：{value}",
	"device.controlled": "群组受控",
	"device.events": "{date}的事件",
	"device.in_archive": "仅在归档中：{group}",
	"device.missing_hint": "Home Assistant 中已找不到此设备。可替换为新设备（保留装饰名称、子群组和位置），也可移除。",
	"device.no_events": "当天没有事件。",
	"device.open": "查看{name}的详情",
	"device.remove": "从群组移除",
	"device.turn_off": "立即关闭",
	"device.turn_on": "立即开启",
	"device.unassigned": "此设备不属于任何活动群组。",
	"device.week": "过去7天",
	"discard.leave": "放弃更改",
	"discard.stay": "继续编辑",
	"discard.text": "此群组的更改尚未保存。",
	"discard.title": "放弃更改？",
	"edge.clock": "时间",
	"edge.not_after": "最晚",
	"edge.not_before": "最早",
	"edge.sunrise": "日出",
	"edge.sunset": "日落",
	"edge.time": "固定时间",
	"editor.add": "添加",
	"editor.add_devices": "添加设备",
	"editor.add_subgroup": "添加子群组",
	"editor.add_window": "添加时间段",
	"editor.advanced": "显示高级设置",
	"editor.already_here": "已在此群组中",
	"editor.as_text": "以文本显示",
	"editor.clear_all": "全部恢复自动模式",
	"editor.computed": "今天：{start}–{end}",
	"editor.decor_name": "装饰名称",
	"editor.device_missing": "Home Assistant 中已找不到",
	"editor.devices": "设备（{n}）",
	"editor.devices_n": "{n, plural, other {#台设备}}",
	"editor.discard": "放弃更改",
	"editor.early_at": "按固定时间或日出/日落",
	"editor.early_before_end": "群组结束前几分钟",
	"editor.early_end": "提前关闭",
	"editor.early_none": "不提前",
	"editor.end": "结束",
	"editor.end_next_day": "次日结束",
	"editor.errors": "{n, plural, other {有#处问题}}，暂不能保存",
	"editor.help_devices": "管理群组的插座和灯光。装饰名称仅供本装饰季使用，不会更改 Home Assistant 中的名称。每台设备只能归入一个活动群组，可选“移至此处”转入。选“替换”可更换故障设备，并保留名称、子群组和位置。",
	"editor.help_how": "设置设备在时间段开始和结束时如何开关：同时、依次或按随机顺序间隔执行。无线信号弱时可错开操作。",
	"editor.help_of": "帮助：{name}",
	"editor.help_presence": "可选规则：仅在有人在家时开启，或在有人在家时提前关闭。没有在家状态数据时，仅按时间计划执行。",
	"editor.help_preview": "查看今天、明天或未来7天群组将如何按当前设置运行，包括未保存的设置。",
	"editor.help_subgroups": "子群组可跳过部分时间段、提前关闭，并可单独设置在家规则。请在上方“设备”中分配设备。子群组不会在所属群组的时间段之外按计划开启。",
	"editor.help_when": "设置装饰开启的时间段：用固定时间，或在日出/日落前后偏移若干分钟，也可只在每周指定日期运行。应用模板会替换所有时间段。装饰季设置可限制整个群组每年的运行日期。",
	"editor.how": "开关方式",
	"editor.impact": "{n, plural, other {保存后将立即按计划校准#台设备的状态}}",
	"editor.main_part": "主群组",
	"editor.move_down": "下移",
	"editor.move_here": "移至此处",
	"editor.move_up": "上移",
	"editor.name": "名称",
	"editor.names_reset": "重置装饰名称…",
	"editor.names_reset_do": "删除名称",
	"editor.names_reset_text": "{n, plural, other {将删除#个名称}}，不会切换任何设备。",
	"editor.no_devices": "暂无设备",
	"editor.not_found": "此群组不存在。",
	"editor.occasion": "主题",
	"editor.off": "关",
	"editor.on": "开",
	"editor.presence": "在家状态",
	"editor.presence_inherit": "沿用群组设置",
	"editor.presence_none": "无",
	"editor.presence_own": "单独设置",
	"editor.preview": "按日预览",
	"editor.preview_day_none": "没有计划。",
	"editor.preview_none": "今天没有计划",
	"editor.preview_sticky": "今天：开启 {on}，关闭 {off}",
	"editor.preview_today": "今天",
	"editor.preview_tomorrow": "明天",
	"editor.preview_week": "7天",
	"editor.pv_off": "关闭{what}",
	"editor.pv_on": "开启{what}",
	"editor.reload": "重新加载",
	"editor.remote_changed": "此群组已在别处修改。当前更改尚未保存。",
	"editor.remove_device": "移除{name}",
	"editor.remove_subgroup_of": "移除子群组{name}",
	"editor.remove_window": "移除时间段",
	"editor.save": "保存",
	"editor.save_bar": "保存",
	"editor.season": "仅在指定日期范围内运行",
	"editor.season_from": "起始日期（含当天）",
	"editor.season_hint": "每年自动重复。",
	"editor.season_on": "装饰季",
	"editor.season_suggest": "采用此主题的建议日期",
	"editor.season_title": "每年的日期范围",
	"editor.season_to": "结束日期（含当天）",
	"editor.start": "开始",
	"editor.sub_assign": "分配设备",
	"editor.sub_assign_hint": "尚无设备。请在上方“设备”中为设备选择子群组。",
	"editor.sub_auto_hint": "关闭后：自动模式不再开关此子群组的任何设备，也不按主群组的时间开关。仍可手动操作。",
	"editor.sub_auto_now": "立即生效，无需保存。",
	"editor.sub_auto_on": "自动开关设备",
	"editor.sub_auto_unsaved": "保存子群组后可用。",
	"editor.sub_general": "名称和设备",
	"editor.sub_no_rules": "无单独规则",
	"editor.sub_rules_hint": "关闭后：忽略此子群组的单独规则（时间段、提前关闭、在家状态），其设备与主群组完全一致地开关。规则仍会保留。",
	"editor.sub_rules_ignored": "规则已忽略",
	"editor.sub_rules_on": "应用单独规则",
	"editor.sub_without": "不含{windows}",
	"editor.subgroup": "子群组",
	"editor.subgroup_name": "子群组名称",
	"editor.subgroup_presence": "子群组的在家状态",
	"editor.subgroup_unnamed": "子群组",
	"editor.subgroup_windows": "此子群组使用的时间段",
	"editor.subgroups": "子群组（{n}）",
	"editor.subgroups_empty_short": "无，所有设备一起开关",
	"editor.subgroups_explain": "子群组随所属群组运行，只能增加限制，例如提前关闭或单独设置在家规则。",
	"editor.templates": "模板",
	"editor.unnamed": "未命名群组",
	"editor.unsaved": "未保存的更改",
	"editor.weekdays": "每周运行日",
	"editor.when": "运行时间",
	"editor.when_none": "暂无时间段",
	"editor.window_name": "时间段名称",
	"editor.window_skipped": "今天跳过此时间段（{reason}）",
	"editor.window_unnamed": "时间段",
	"error.device_conflict": "有设备已在其他活动群组中。",
	"error.duration_or_until": "请二选一：时长或结束时间。",
	"error.entity_required": "请选择设备。",
	"error.error": "出现错误。",
	"error.group_archived": "无法编辑已归档的群组，请先恢复。",
	"error.group_or_config": "内部错误：缺少群组或配置草稿。",
	"error.invalid_config": "设置无效。",
	"error.invalid_group": "群组无效。",
	"error.no_dawn": "今天没有日出，无法确定清晨（日出后30分钟）。",
	"error.not_loaded": "Decor Scheduler 尚未加载。",
	"error.revision_required": "内部错误：缺少配置版本，请重新加载。",
	"error.same_group": "设备已在此群组中。",
	"error.stale_revision": "内容已变更，请重新加载后重试。",
	"error.unauthorized": "仅管理员可执行此操作。",
	"error.unknown_group": "此群组已不存在，请重新加载。",
	"error.unknown_history": "该配置版本已不存在。",
	"error.unknown_member": "此设备已不属于该群组，请重新加载。",
	"error.unknown_subgroup": "此子群组已不存在，请重新加载。",
	"error.unknown_template": "此模板已不存在。",
	"error.until_in_past": "结束时间已过。",
	"exec.failed": "失败",
	"exec.pending": "等待确认",
	"exec.unavailable": "无法连接",
	"group.archive": "归档",
	"group.automation": "自动模式",
	"group.automation_of": "{name}的自动模式",
	"group.automation_off": "已关闭",
	"group.automation_on": "已启用",
	"group.automation_paused": "已暂停",
	"group.by_hand": "手动开启或关闭",
	"group.copy_name": "{name}（副本）",
	"group.count_on": "{on}/{total}台已开启",
	"group.delete": "删除",
	"group.duplicate": "创建副本",
	"group.manual_of": "手动开启或关闭{name}",
	"group.more": "{name}的更多操作",
	"group.next": "下次切换：{when}",
	"group.next_none": "没有计划的切换",
	"group.now": "{state, select, on {当前开启} other {当前关闭}}",
	"group.open": "打开群组{name}",
	"group.save_template": "另存为模板",
	"group.unreachable": "{n}台无法连接",
	"groups.count": "{n, plural, other {#个群组}}",
	"groups.new": "添加群组",
	"groups.subtitle": "{groups, plural, other {#个活动群组}} · {occasions, plural, other {#个主题}}",
	"hist.action.baseline": "初始配置",
	"hist.action.config_apply": "已应用配置",
	"hist.action.entity_renamed": "已在 Home Assistant 中重命名设备",
	"hist.action.group_archive": "已归档群组",
	"hist.action.group_create": "已创建群组",
	"hist.action.group_delete": "已删除群组",
	"hist.action.group_duplicate": "已创建群组副本",
	"hist.action.group_restore": "已恢复群组",
	"hist.action.group_update": "已编辑群组",
	"hist.action.member_add": "已添加设备",
	"hist.action.member_move": "已移动设备",
	"hist.action.member_remove": "已移除设备",
	"hist.action.member_reorder": "已调整顺序",
	"hist.action.member_replace": "已替换设备",
	"hist.action.member_set": "已编辑设备",
	"hist.action.names_reset": "已删除装饰名称",
	"hist.action.other": "更改",
	"hist.action.restore": "已恢复旧版配置",
	"hist.action.season_end": "装饰季已结束",
	"hist.action.season_start": "装饰季已开始",
	"hist.action.settings": "已更改设置",
	"hist.back_online": "设备已恢复连接",
	"hist.command": "已发出指令：{state, select, on {开启} off {关闭} other {未知}}（{reason}）",
	"hist.config": "配置已变更：{action}",
	"hist.debounce": "设备报告{state, select, on {已开启} off {已关闭} other {状态有变}}，等待状态稳定",
	"hist.external_ignored": "群组不受控，忽略外部操作（{source, select, user {用户} automation {自动化} other {在设备上或 Home Assistant 外操作}}）",
	"hist.failed": "{state, select, on {开启} off {关闭} other {切换}}失败",
	"hist.ha_start": "Home Assistant 已启动",
	"hist.ha_stop": "Home Assistant 已停止",
	"hist.history_gap_offline": "Home Assistant 曾停止运行，将补执行错过的操作",
	"hist.history_gap_unknown": "Home Assistant 意外停止，停机时长未知，将补执行错过的操作",
	"hist.manual_detected": "外部操作：{state, select, on {开启} off {关闭} other {切换}}（{source, select, user {用户} automation {自动化} other {在设备上或 Home Assistant 外操作}}），已进入手动模式",
	"hist.member_conflict": "设备同时属于两个群组",
	"hist.not_reached": "未能连接设备（{reason}）",
	"hist.offline": "{state, select, on {开启} off {关闭} other {切换}}时无法连接设备（{reason}）",
	"hist.ov.absence_began": "已无人在家",
	"hist.ov.dawn": "清晨（日出后30分钟）",
	"hist.ov.early_off_time": "提前关闭时间",
	"hist.ov.max_48h": "已过48小时",
	"hist.ov.switch_point": "下次切换时间",
	"hist.override_dropped": "群组不受控，已取消手动模式",
	"hist.override_ended": "手动模式已结束（{reason}）",
	"hist.override_ended_plain": "手动模式已结束",
	"hist.override_expired_offline": "手动模式在设备离线期间结束",
	"hist.pause_ended": "暂停已结束",
	"hist.presence.absent": "无人在家",
	"hist.presence.present": "有人在家",
	"hist.presence.unknown": "无数据",
	"hist.presence_changed": "在家状态：{from} → {to}",
	"hist.reason.added": "新加入群组",
	"hist.reason.automation_on": "已启用自动模式",
	"hist.reason.back_online": "设备已恢复连接",
	"hist.reason.clear_override": "恢复自动模式",
	"hist.reason.config_saved": "已保存设置",
	"hist.reason.dawn": "清晨（日出后30分钟）",
	"hist.reason.direct": "直接指令",
	"hist.reason.early_off_time": "提前关闭时间",
	"hist.reason.echo_correction": "根据状态反馈纠正",
	"hist.reason.other": "其他原因",
	"hist.reason.pause_ended": "暂停已结束",
	"hist.reason.plan": "时间计划",
	"hist.reason.presence": "在家状态",
	"hist.reason.reconcile": "与计划同步",
	"hist.reason.release": "释放设备",
	"hist.reason.restored": "群组已恢复",
	"hist.reason.retry": "重试",
	"hist.reason.retry_dropped": "已取消重试",
	"hist.reason.season_end": "装饰季已结束",
	"hist.reason.temporary": "临时开关",
	"hist.reason.temporary_ended": "临时开关已结束",
	"hist.reason.temporary_restore": "临时开关前的状态",
	"hist.release": "设备已释放",
	"hist.skip.away": "无人在家",
	"hist.skip.early_end": "子群组提前关闭",
	"hist.skip.early_off_present": "有人在家，提前关闭",
	"hist.skip.manual": "手动模式",
	"hist.skip.missing": "设备缺失",
	"hist.skip.not_controlled": "群组当前不受控",
	"hist.skip.not_today": "今天没有时间段",
	"hist.skip.on_schedule": "已符合计划",
	"hist.skip.other": "其他原因",
	"hist.skip.retry_obsolete": "无需重试",
	"hist.skip.schedule": "与计划不符",
	"hist.skip.send_obsolete": "发送前已失效",
	"hist.skip.temporary": "临时开关优先",
	"hist.skip.window_excluded": "此时间段今天不适用",
	"hist.skipped": "已跳过{what, select, on {开启} off {关闭} other {指令}}：{reason}",
	"hist.temporary_dropped_offline": "设备离线，已取消临时开关",
	"hist.temporary_ended": "临时开关已结束",
	"hist.unavailable": "无法连接设备",
	"hist.waiting_stagger": "等待轮到此设备",
	"history.all_groups": "所有群组",
	"history.config_only": "仅配置更改",
	"history.empty": "暂无记录。",
	"history.filter": "筛选",
	"history.group": "群组",
	"history.only_deviations": "仅显示偏差和异常",
	"history.unknown_user": "未知",
	"legend.now": "当前时间{time}",
	"legend.soll": "计划开启",
	"light_profile.add": "添加灯具…",
	"light_profile.add_point": "添加点",
	"light_profile.both": "颜色和亮度",
	"light_profile.brightness": "仅亮度",
	"light_profile.brightness_pct": "亮度 (%)",
	"light_profile.color_only": "仅颜色",
	"light_profile.controls": "要控制的参数",
	"light_profile.fixed": "固定值",
	"light_profile.help": "未设置灯光配置文件时，自动控制只负责开关灯。设置后，只调整您选定的参数。一个点表示固定值；多个点可设置渐变，每分钟更新一次。",
	"light_profile.none": "仅开关",
	"light_profile.point": "时间段的 {percent}%",
	"light_profile.remove": "删除{name}的灯光配置文件",
	"light_profile.remove_point": "移除点：{point}",
	"light_profile.rgb": "颜色",
	"light_profile.title": "灯光配置文件",
	"master.pause": "全部暂停",
	"master.pause_text": "总开关关闭时，设备不会自动切换。直接指令仍然有效，各群组保留原有设置。",
	"master.paused": "已暂停",
	"master.resume": "恢复",
	"master.resume_text": "所有受控群组将立即与各自的计划同步。",
	"master.running": "运行中",
	"master.title": "自动模式（所有群组）",
	"names.none": "所选范围内没有可删除的名称。",
	"names.reset_subgroup": "重置此子群组的名称…",
	"names.scope": "要删除哪些名称？",
	"names.scope_group": "整个群组",
	"names.scope_main": "仅主群组（不含子群组）",
	"names.scope_member": "单台设备",
	"names.scope_subgroup": "子群组{name}",
	"nav.groups": "群组",
	"nav.history": "历史",
	"nav.overview": "概览",
	"nav.search": "搜索",
	"notice.conflict": "{device}同时属于两个活动群组。",
	"notice.count": "{n, plural, other {#条提示}}",
	"notice.failed": "多次尝试后仍无法切换{device}。",
	"notice.manual": "有人在设备上或 Home Assistant 外操作了{device}。",
	"notice.manual_automation": "{device}由其他自动化切换。",
	"notice.missing": "Home Assistant 中已找不到{device}（群组{group}）。",
	"notice.more": "{n, plural, other {另有#条}}",
	"notice.none": "暂无提示。",
	"notice.offline": "无法连接{device}，恢复连接后将开启。",
	"notice.source": "无法连接在家状态数据源（{device}）。",
	"notice.title": "提示",
	"occasion.fasching": "狂欢节",
	"occasion.feier": "庆祝活动",
	"occasion.fruehling": "春季",
	"occasion.ganzjaehrig": "全年",
	"occasion.halloween": "万圣节",
	"occasion.herbst": "秋季",
	"occasion.ostern": "复活节",
	"occasion.sommer": "夏季",
	"occasion.sonstiges": "其他",
	"occasion.weihnachten": "圣诞节",
	"occasion.winter": "冬季",
	"overview.day_choice": "选择日期",
	"overview.device_note": "{device}：{note}",
	"overview.empty_text": "为装饰插座和灯光创建群组，设置开启时间，剩下的交给群组。",
	"overview.empty_title": "暂无装饰群组",
	"overview.group_plan": "{name}在{day}的日程安排",
	"overview.hold": "{reason, select, master_off {所有群组的自动模式已关闭} paused_until {自动模式已暂停，持续至{until}} off_season {不在装饰季范围内} subgroup_paused {子群组的自动模式已关闭} other {自动模式已关闭}}。此处只能开启或关闭，不能设定结束时间。",
	"overview.master_off": "自动模式已暂停，设备不会自动切换。",
	"overview.no_devices": "此群组中暂无设备。",
	"overview.offline": "{device} 处于离线状态。",
	"overview.only_noteworthy": "仅显示需留意的项目",
	"overview.part_manual": "已手动操作。",
	"overview.pick_day": "选择日期",
	"overview.plan_loading": "正在加载日程……",
	"overview.plan_retry": "无法加载日程安排——请重试",
	"overview.presence_effect": "在家规则会影响这一天的设备开关操作。",
	"overview.presence_future": "在家状态可能影响设备何时开启或关闭。目前还不确定这一天会受到什么影响。",
	"overview.presence_no_effect": "目前尚未发现这一天的开关操作受到在家规则影响。",
	"overview.presence_off": "{time} · {device}：在家规则触发了关闭命令。",
	"overview.presence_on": "{time} · {device}：在家规则触发了开启命令。",
	"overview.presence_skipped": "{time} · {device}：因在家规则跳过了计划的开关操作。",
	"overview.sub_past": "{date} · 回顾",
	"overview.sub_plan": "{date} · 仅计划",
	"overview.sub_today": "{date} · 今天",
	"overview.temp_all": "临时{state, select, on {开启} other {关闭}}：自动模式暂不生效，持续至{until}。",
	"overview.temp_part": "{name}临时{state, select, on {开启} other {关闭}}：自动模式暂不生效，持续至{until}。",
	"overview.temp_some": "{n, plural, other {#台设备}}临时{state, select, on {开启} other {关闭}}：其自动模式暂不生效，持续至{until}。",
	"overview.today": "今天",
	"overview.tomorrow": "明天",
	"overview.yesterday": "昨天",
	"panel.admin_only": "仅管理员可使用 Decor Scheduler 面板。",
	"panel.error": "无法加载数据。",
	"panel.menu": "打开侧边栏",
	"panel.retry": "重试",
	"panel.title": "装饰",
	"pattern.and": "至",
	"pattern.between": "随机范围",
	"pattern.fixed": "固定",
	"pattern.interval": "开关间隔",
	"pattern.jitter": "开始时间的随机偏移±",
	"pattern.like_on": "与开启相同",
	"pattern.off_like_on": "沿用开启时的设置",
	"pattern.random": "随机顺序",
	"pattern.random_interval": "随机",
	"pattern.reverse": "关闭时反转顺序",
	"pattern.sequential": "依次",
	"pattern.simultaneous": "同时",
	"presence.absent_after": "连续未检测到有人的时间达到以下时长后，视为不在家",
	"presence.add_helper": "辅助元素",
	"presence.add_motion": "运动/人体存在传感器",
	"presence.add_tracker": "人员/设备追踪器",
	"presence.bedroom_hint": "普通运动传感器无法检测到熟睡的人。卧室建议使用人员实体或毫米波人体存在传感器。",
	"presence.change": "选择实体：{name}",
	"presence.choose": "选择…",
	"presence.early_off_at": "提前关闭时间",
	"presence.early_off_when_present": "有人在家时提前关闭",
	"presence.early_off_when_present_hint": "从所选时间起，有人在家则关闭；无人在家则保持开启，直到正常结束。",
	"presence.kind_helper": "辅助元素",
	"presence.kind_motion": "运动/人体存在传感器",
	"presence.kind_tracker": "人员/设备追踪器",
	"presence.more": "{n, plural, other {还有#个结果}}，请缩小搜索范围。",
	"presence.need_source": "请至少添加一个数据源，才能保存。",
	"presence.none": "不考虑在家状态",
	"presence.none_hint": "仅按时间计划执行。",
	"presence.none_summary": "不考虑在家状态",
	"presence.only_when_present": "仅在有人在家时开启",
	"presence.only_when_present_hint": "无人在家时关闭，有人回来时重新开启。",
	"presence.present_when": "实体处于以下状态时，表示有人在家",
	"presence.remove_source_of": "移除数据源{name}",
	"presence.rule": "规则",
	"presence.search": "按名称或实体搜索",
	"presence.sources": "数据源（任一满足即可）",
	"presence.tracker_note": "离家至少10分钟后视为不在家。",
	"presence.when_off": "关",
	"presence.when_on": "开",
	"reason.away": "关闭：无人在家（时间段到{until}结束）",
	"reason.early_end": "关闭：子群组提前关闭（时间段到{until}结束）",
	"reason.early_off_present": "关闭：已到提前关闭时间，且有人在家（时间段到{until}结束）",
	"reason.manual": "{state, select, on {开启} off {关闭} other {未知}}：{source, select, user {在 Home Assistant 中手动操作} automation {由自动化操作（视为手动模式）} other {在设备上或 Home Assistant 外操作}}，自{since}起，持续至{until}",
	"reason.missing": "缺失：Home Assistant 中已找不到{entity}",
	"reason.not_controlled.master_off": "不受控：总开关已关闭（所有群组的自动模式已暂停）",
	"reason.not_controlled.off_season": "不受控：不在装饰季范围内（下次开始：{until}）",
	"reason.not_controlled.paused": "不受控：群组的自动模式已暂停",
	"reason.not_controlled.paused_until": "不受控：暂停至{until}",
	"reason.not_controlled.subgroup_paused": "不受控：子群组的自动模式已暂停",
	"reason.not_today": "关闭：今天没有时间段",
	"reason.on_schedule": "开启：时间段到{until}结束",
	"reason.presence_unclear": "在家状态未知，按时间计划执行",
	"reason.schedule": "关闭：不在时间段内",
	"reason.temporary": "{state, select, on {开启} off {关闭} other {未知}}：临时开关，持续至{until}",
	"reason.unknown": "未知原因（{code}）",
	"reason.window_excluded": "关闭：子群组未选用此时间段",
	"release.archive_mode": "归档时是否保留设备列表",
	"release.do_archive": "归档",
	"release.do_delete": "删除",
	"release.do_remove-member": "移除",
	"release.res_already_off": "原本已关闭",
	"release.res_not_reached": "无法连接",
	"release.res_sent": "已确认关闭",
	"release.result": "各设备的结果",
	"release.text_archive": "群组{name}将停止控制并释放其设备。",
	"release.text_delete": "群组{name}将被永久删除。",
	"release.text_remove-member": "{name}将从此群组中释放。",
	"release.title_archive": "归档{name}",
	"release.title_delete": "删除{name}",
	"release.title_remove-member": "移除{name}",
	"release.turn_off": "立即关闭",
	"release.turn_off_hint": "仅向当前可连接的设备发送一次指令，之后不会补发。",
	"release.with_devices": "保留设备列表",
	"release.with_devices_hint": "保留设备列表和装饰名称。",
	"release.without_devices": "不保留设备列表",
	"release.without_devices_hint": "仅保留设置。",
	"replace.btn": "替换…",
	"replace.btn_of": "替换{name}",
	"replace.busy": "已在活动群组中，请先从原群组移除。",
	"replace.do": "用此设备替换",
	"replace.hint": "新设备将沿用装饰名称、子群组和位置。它不能已属于其他活动群组。",
	"replace.self": "原设备",
	"replace.title": "替换{name}",
	"search.active": "活动群组",
	"search.also_archive": "也在归档中：{group}",
	"search.archive": "仅在归档中",
	"search.assign_text": "要将{device}分配到哪个群组？",
	"search.blocked_by_groups": "无法分配：此 Home Assistant 群组的某个成员已属于其他群组。",
	"search.free": "未分配",
	"search.hint": "按装饰名称、Home Assistant 名称或区域搜索，也可用旧名称和旧区域。",
	"search.none": "未找到结果。",
	"search.only_archive": "仅在归档中：{group}",
	"search.placeholder": "搜索设备",
	"search.short": "搜索设备",
	"search.title": "搜索设备",
	"search.to_group": "分配到群组…",
	"season.devices_on": "{n, plural, other {#台设备已开启}}",
	"season.end": "结束装饰季",
	"season.end_effect": "暂停所选群组的自动模式，并删除其装饰名称。",
	"season.end_title": "结束装饰季：{occasion}",
	"season.has_own_season": "此群组有独立的装饰季范围，本会从{date}起自动停止运行。现在结束装饰季会关闭自动模式，明年不会自动启动。",
	"season.none": "没有符合条件的群组。",
	"season.paused_hold": "已暂停的群组仍占用设备。要释放设备，请归档群组。",
	"season.start": "开始装饰季",
	"season.start_effect": "重新启用自动模式并与计划同步。之后可填写装饰名称。",
	"season.start_title": "开始装饰季：{occasion}",
	"settings.changes": "{n, plural, other {#项更改}}",
	"settings.dawn": "清晨规则",
	"settings.dawn_hint": "在所有时间段之外手动开启的设备，将在清晨（日出后30分钟）关闭。",
	"settings.docs": "文档",
	"settings.echo": "状态回报识别时限",
	"settings.echo_hint": "在自身发出指令后的这段时间内，与指令一致的状态回报视为确认，而不是手动操作。设备响应较慢时请调高。",
	"settings.group_removed": "已删除的群组",
	"settings.history_days": "历史保留天数",
	"settings.history_days_hint": "开关记录和更改在历史中保留的天数，更早的条目会被删除。",
	"settings.no_changes": "无更改",
	"settings.restore": "恢复此版本",
	"settings.restore_affects": "立即切换：{devices}",
	"settings.restore_affects_none": "没有设备会立即切换。",
	"settings.restore_errors": "无法恢复此版本：",
	"settings.restore_removes": "恢复后将删除的群组：",
	"settings.restore_runtime": "不会恢复之前的暂停、手动模式或临时开关。",
	"settings.restore_skipped": "已跳过（已归档，请从归档恢复）：",
	"settings.restore_stale": "配置已变更，已更新预览。",
	"settings.restore_text": "恢复{time}的版本：{summary}",
	"settings.settle": "启动后等待稳定的时间",
	"settings.settle_hint": "Home Assistant 重启后的等待时间，以便所有设备回报状态，之后自动模式会按计划校正。",
	"settings.state_off": "关",
	"settings.state_on": "开",
	"settings.title": "设置",
	"settings.tour": "介绍与导览",
	"settings.undo": "撤消更改",
	"settings.undo_empty": "没有更早的版本。",
	"status.away": "关闭：无人在家",
	"status.early_off": "提前关闭：有人在家",
	"status.manual_off": "手动模式（关）",
	"status.manual_on": "手动模式（开）",
	"status.no_devices": "无设备",
	"status.not_today": "今天没有时间段",
	"status.off_schedule": "关闭",
	"status.off_season": "不在装饰季范围内",
	"status.on_schedule": "开启",
	"status.partly_manual": "部分设备处于手动模式",
	"status.paused": "已暂停",
	"status.problem": "异常",
	"status.switching": "正在切换",
	"status.temporary": "临时开关",
	"template.all_night": "整夜",
	"template.apply": "应用模板",
	"template.ask_text": "{n, plural, other {时间段将被替换，以下#项子群组设置将丢失：}}",
	"template.ask_title": "应用模板{name}？",
	"template.ask_undo": "保存前可以撤消。",
	"template.custom": "自定义",
	"template.early_before": "群组结束前{n}分钟",
	"template.evening": "晚间",
	"template.loss_early": "{subgroup}：在{window}时间段内提前关闭（{what}）",
	"template.loss_excluded": "{subgroup}：不使用{window}时间段",
	"template.morning_evening": "早晚",
	"timed.custom": "其他…",
	"timed.date": "日期",
	"timed.do_temporary": "确认",
	"timed.ends_at": "于{when}结束",
	"timed.for": "持续时长",
	"timed.off": "关",
	"timed.on": "开",
	"timed.problem_duration_invalid": "请选择时长。",
	"timed.problem_too_far": "所选时间距现在太远。",
	"timed.problem_until_in_past": "所选时间已过。",
	"timed.problem_until_missing": "请选择日期和时间。",
	"timed.state": "开关",
	"timed.temporary_btn": "临时开启或关闭…",
	"timed.temporary_note": "结束后恢复按计划运行；若群组不受控，则恢复原状态。若有人在设备上手动开关，该设备的临时开关立即结束。",
	"timed.temporary_title": "临时开关：{name}",
	"timed.time": "时间",
	"timed.until": "或指定结束时间",
	"timed.until_pick": "指定结束日期和时间",
	"toast.added": "已添加设备",
	"toast.archived": "已归档群组",
	"toast.cleared": "已恢复自动模式",
	"toast.created": "已创建群组",
	"toast.deleted": "已删除群组",
	"toast.device_added_draft": "已添加，保存后生效",
	"toast.duplicated": "已创建群组副本",
	"toast.master_off": "自动模式已暂停",
	"toast.master_on": "自动模式已恢复",
	"toast.moved": "已移动设备",
	"toast.names_reset": "已删除装饰名称",
	"toast.removed": "已移除设备",
	"toast.replaced": "已替换设备",
	"toast.restored": "已恢复群组",
	"toast.restored_config": "已恢复配置版本",
	"toast.saved": "已保存",
	"toast.season_ended": "装饰季已结束",
	"toast.season_started": "装饰季已开始",
	"toast.switched_off": "已关闭",
	"toast.switched_on": "已开启",
	"toast.template_applied": "已应用模板，时间段已替换。",
	"toast.template_saved": "已保存模板",
	"toast.temporary": "已设置临时开关",
	"tour.choose": "要查看导览吗？",
	"tour.demo_banner": "演示模式：不会保存更改或切换设备",
	"tour.demo_note": "演示模式：未作任何更改。",
	"tour.done": "完成",
	"tour.end": "退出",
	"tour.idea1": "装饰可以换，设置会保留。",
	"tour.idea1_title": "装饰常换，设置常在",
	"tour.idea2": "设定哪些装饰何时开启，剩下的交给群组。即使重启或无线连接中断，计划也会继续执行。",
	"tour.idea2_title": "开启时间由你决定",
	"tour.idea3": "如果设备没开，旁边就会显示原因。",
	"tour.idea3_title": "原因一目了然",
	"tour.later": "稍后",
	"tour.long": "详细导览（14步）",
	"tour.s_archive": "已归档的群组不再控制设备，并会释放其设备。",
	"tour.s_archive_title": "归档",
	"tour.s_automation": "关闭自动模式会暂停群组，直接指令仍然有效。",
	"tour.s_automation_title": "群组的自动模式",
	"tour.s_dashboard": "可以在普通仪表盘上放置群组开关和状态，家中其他人无需管理员权限即可使用。",
	"tour.s_dashboard_title": "仪表盘",
	"tour.s_editor": "在“运行时间”中，可为时间段内的每盏灯设置固定的颜色和亮度，也可设置渐变。",
	"tour.s_editor_title": "群组编辑器",
	"tour.s_groups": "可在此开启或关闭每个群组的自动模式。点按名称即可编辑群组。",
	"tour.s_groups_title": "群组",
	"tour.s_help": "点击此按钮可随时重新打开介绍。",
	"tour.s_help_title": "帮助",
	"tour.s_history": "查看群组做过的所有决定，包括跳过的开关操作。",
	"tour.s_history_title": "历史",
	"tour.s_manual": "手动开关设备后，该设备会保持当前状态，直到它的下次计划切换。",
	"tour.s_manual_title": "手动模式",
	"tour.s_names": "可给每个插座临时起个名字，例如“窗边星星灯”。可在编辑器中按群组重置。",
	"tour.s_names_title": "装饰名称",
	"tour.s_overview": "查看每个组的日程安排以及最重要的通知。",
	"tour.s_overview_title": "概览",
	"tour.s_search": "搜索设备并查看所属群组。",
	"tour.s_search_title": "搜索",
	"tour.s_season": "圣诞节过后可以结束装饰季：暂停自动模式并删除装饰名称。明年再开始。",
	"tour.s_season_title": "结束和开始装饰季",
	"tour.s_statusline": "通知会告知您，例如哪些设备无法连接。",
	"tour.s_statusline_title": "状态说明",
	"tour.s_temporary": "此开关可将群组开启或关闭一段时间，或持续至指定时刻，到期后按计划运行。若自动模式已关闭，则只进行开启或关闭。",
	"tour.s_temporary_title": "临时开启或关闭",
	"tour.s_timebar": "时间条显示群组计划开启的时段。",
	"tour.s_timebar_title": "24小时时间轴",
	"tour.short": "快速导览（5步）",
	"tour.step": "第{n}步，共{total}步",
	"tour.title": "介绍",
	"winskip.other": "其他原因",
	"winskip.out_of_season": "不在装饰季范围内",
	"winskip.sun_event_missing": "当天未发生所需的太阳事件",
	"winskip.weekday": "当天不在指定的每周运行日内",
	"winskip.window_empty": "结束不晚于开始",
	"winskip.window_invalid": "时间限制相互冲突",
	"winskip.window_too_long": "时间段将超过24小时"
};
// src/i18n/icu.ts
function Fi(e, t) {
	let n = 0;
	for (let r = t; r < e.length; r++) if (e[r] === "{") n++;
	else if (e[r] === "}" && --n === 0) return r;
	return -1;
}
function Ii(e) {
	let t = [], n = "", r = 0;
	for (; r < e.length;) {
		let i = e[r];
		if (i === "{") {
			let i = Fi(e, r);
			if (i < 0) throw Error(`unbalanced braces in "${e}"`);
			n && t.push({
				kind: "text",
				text: n
			}), n = "", t.push(Li(e.slice(r + 1, i))), r = i + 1;
		} else n += i, r++;
	}
	return n && t.push({
		kind: "text",
		text: n
	}), t;
}
function Li(e) {
	let t = e.indexOf(",");
	if (t < 0) return {
		kind: "arg",
		name: e.trim()
	};
	let n = e.slice(0, t).trim(), r = e.slice(t + 1), i = r.indexOf(",");
	if (i < 0) throw Error(`bad argument "{${e}}"`);
	let a = r.slice(0, i).trim();
	if (a !== "plural" && a !== "select") throw Error(`unsupported type "${a}"`);
	let o = /* @__PURE__ */ new Map(), s = r.slice(i + 1), c = 0;
	for (; c < s.length;) {
		for (; c < s.length && /\s/.test(s[c] ?? "");) c++;
		if (c >= s.length) break;
		let t = s.indexOf("{", c);
		if (t < 0) throw Error(`bad options in "{${e}}"`);
		let n = s.slice(c, t).trim(), r = Fi(s, t);
		if (r < 0) throw Error(`unbalanced options in "{${e}}"`);
		o.set(n, Ii(s.slice(t + 1, r))), c = r + 1;
	}
	if (!o.has("other")) throw Error(`"other" missing in "{${e}}"`);
	return {
		kind: a,
		name: n,
		options: o
	};
}
function Ri(e, t, n, r = (e) => e) {
	let i = (e, a) => e.map((e) => {
		if (e.kind === "text") return r((e.text ?? "").replace(/#/g, a === void 0 ? "#" : "")).replace(/\uE000/g, a ?? "");
		let o = t[e.name ?? ""];
		if (e.kind === "arg") return o === void 0 ? "" : String(o);
		let s = e.options;
		if (e.kind === "select") return i(s.get(String(o)) ?? s.get("other"), a);
		let c = Number(o), l = s.get(`=${c}`);
		if (l) return i(l, String(c));
		let u = new Intl.PluralRules(n).select(c);
		return i(s.get(u) ?? s.get("other"), String(c));
	}).join("");
	return i(Ii(e));
}
var zi = Object.fromEntries(Object.entries(/* @__PURE__ */ Object.assign({
	"./de.json": pi,
	"./en.json": hi,
	"./es.json": _i,
	"./fr.json": yi,
	"./it.json": xi,
	"./nl.json": Ci,
	"./pl.json": Ti,
	"./pt-BR.json": Di,
	"./pt.json": ki,
	"./sv.json": ji,
	"./zh-Hans.json": Ni
})).map(([e, t]) => [e.slice(2, -5), t.default])), Bi = gi, Vi = Object.fromEntries(Object.keys(zi).map((e) => [e.toLowerCase(), e])), Hi = "pseudo", Ui = {
	a: "á",
	e: "é",
	i: "í",
	o: "ó",
	u: "ú",
	y: "ý",
	A: "Á",
	E: "É",
	I: "Í",
	O: "Ó",
	U: "Ú",
	c: "ç",
	n: "ñ"
};
function Wi(e) {
	return e.replace(/[A-Za-zÄÖÜäöü]/g, (e) => {
		let t = Ui[e] ?? e;
		return /[aeiouAEIOUäöüÄÖÜ]/.test(e) ? t + e.toLowerCase() : t;
	});
}
function Gi(e) {
	if (!e) return "en";
	let t = e.toLowerCase();
	return t === "pseudo" || t === "xx" ? Hi : Vi[t] || (t.startsWith("zh") ? Vi["zh-hans"] ?? "en" : Vi[t.split("-")[0] ?? "en"] ?? "en");
}
function Ki(e) {
	let t = Gi(e), n = t === "pseudo" ? Bi : zi[t] ?? Bi, r = t === "pseudo" ? "en" : t === "pt" ? "pt-PT" : t, i = t === "pseudo" ? Wi : void 0;
	return (e, t = {}) => {
		let a = n[e] ?? Bi[e];
		return a === void 0 ? e : Ri(a, t, r, i);
	};
}
// src/nav.ts
function qi(e, t = {}) {
	let n = history.state ? { ...history.state } : null;
	n && delete n.dsSheet, t.replace ? history.replaceState(n, "", e) : history.pushState(n, "", e), window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: t.replace ?? !1 } }));
}
function Ji(e) {
	e.dispatchEvent(new CustomEvent("hass-toggle-menu", {
		bubbles: !0,
		composed: !0
	}));
}
function Yi(e) {
	let [t, n] = e.split("/").filter(Boolean).map(decodeURIComponent);
	switch (t) {
		case "groups": return { view: "groups" };
		case "search": return { view: "search" };
		case "history": return { view: "history" };
		case "group": return n ? {
			view: "group",
			id: n
		} : { view: "groups" };
		case "device": return n ? {
			view: "device",
			id: n
		} : { view: "search" };
		default: return { view: "overview" };
	}
}
function Xi(e, t) {
	let n = e.replace(/\/$/, "");
	switch (t.view) {
		case "overview": return n;
		case "group":
		case "device": return `${n}/${t.view}/${encodeURIComponent(t.id ?? "")}`;
		default: return `${n}/${t.view}`;
	}
}
// src/api.ts
var Zi = class extends Error {
	constructor(e, t) {
		super(t), this.code = e;
	}
}, Qi = class {
	constructor(e) {
		this.hass = e, this.state = () => this.call("state"), this.search = (e, t = 50) => this.call("device/search", {
			query: e,
			limit: t
		}), this.explain = (e, t) => this.call("device/explain", {
			entity_id: e,
			...t ? { group_id: t } : {}
		}), this.deviceHistory = (e, t = 7) => this.call("device/history", {
			entity_id: e,
			days: t
		}), this.history = (e) => this.call("history/list", e), this.preview = (e) => this.call("preview", e), this.groupText = (e) => this.call("group/text", { group_id: e }), this.create = (e) => this.call("group/create", e), this.update = (e, t) => this.call("group/update", {
			group: e,
			revision: t
		}), this.validate = (e, t) => this.call("config/validate", {
			config: e,
			...t === void 0 ? {} : { revision: t }
		}), this.duplicate = (e, t) => this.call("group/duplicate", {
			group_id: e,
			...t ? { name: t } : {}
		}), this.saveTemplate = (e, t) => this.call("group/save_template", {
			group_id: e,
			name: t
		}), this.archive = (e, t, n) => this.call("group/archive", {
			group_id: e,
			with_devices: t,
			turn_off: n
		}), this.restore = (e, t, n = !0, r = [], i = []) => this.call("group/restore", {
			group_id: e,
			dry_run: t,
			automation_on: n,
			...t ? {} : {
				move: r,
				drop: i
			}
		}), this.remove = (e, t) => this.call("group/delete", {
			group_id: e,
			turn_off: t
		}), this.memberAdd = (e) => this.call("member/add", e), this.memberRemove = (e, t, n) => this.call("member/remove", {
			group_id: e,
			member_id: t,
			turn_off: n
		}), this.memberReplace = (e, t, n) => this.call("member/replace", {
			group_id: e,
			member_id: t,
			entity_id: n
		}), this.memberSet = (e) => this.call("member/set", e), this.memberReorder = (e, t) => this.call("member/reorder", {
			group_id: e,
			member_ids: t
		}), this.namesReset = (e) => this.call("names/reset", e), this.seasonDryRun = (e, t) => this.call(`season/${e}`, {
			occasion: t,
			dry_run: !0
		}), this.seasonEnd = (e, t, n) => this.call("season/end", {
			occasion: e,
			group_ids: t,
			turn_off: n
		}), this.seasonStart = (e, t) => this.call("season/start", {
			occasion: e,
			group_ids: t
		}), this.commandSwitch = (e) => this.call("command/switch", e), this.commandTemporary = (e) => this.call("command/temporary", e), this.commandClear = (e) => this.call("command/clear_override", e), this.commandAutomation = (e, t, n) => this.call("command/automation", {
			group_id: e,
			enabled: t,
			...n ? { subgroup_id: n } : {}
		}), this.commandMaster = (e) => this.call("command/master", { enabled: e }), this.settingsSet = (e) => this.call("settings/set", e), this.tour = (e) => this.call("settings/tour", e === void 0 ? {} : { seen: e }), this.configHistory = () => this.call("config/history"), this.configRestore = (e, t, n) => this.call("config/restore", {
			history_id: e,
			dry_run: n,
			...n ? {} : { revision: t }
		});
	}
	setHass(e) {
		this.hass = e;
	}
	async call(e, t = {}) {
		try {
			return await this.hass.callWS({
				type: `decor_scheduler/${e}`,
				...t
			});
		} catch (e) {
			let t = e;
			throw new Zi(t.code ?? "error", t.message ?? String(e));
		}
	}
	subscribe(e) {
		return this.hass.connection.subscribeMessage(e, { type: "decor_scheduler/subscribe" });
	}
};
// src/store.ts
function $i(e, t) {
	if (t.type === "snapshot") return t.state;
	if (t.type === "closed" || !e) return e;
	let { groups: n, removed_groups: r, ...i } = t;
	delete i.type;
	let a = {
		...e,
		...i
	};
	a.groups = {
		...e.groups,
		...n ?? {}
	};
	for (let e of r ?? []) delete a.groups[e];
	return a;
}
var ea = class {
	constructor(e) {
		this.state = null, this.status = "loading", this.error = "", this.unsub = null, this.generation = 0, this.listeners = /* @__PURE__ */ new Set(), this.api = new Qi(e);
	}
	onChange(e) {
		return this.listeners.add(e), () => this.listeners.delete(e);
	}
	emit() {
		for (let e of this.listeners) e();
	}
	setHass(e) {
		this.api.setHass(e);
	}
	async connect() {
		let e = ++this.generation;
		this.disconnect(!1);
		try {
			let t = await this.api.subscribe((t) => {
				e === this.generation && (t.type === "closed" ? this.connect() : (this.state = $i(this.state, t), this.status = "ready", this.emit()));
			});
			e === this.generation ? this.unsub = t : t();
		} catch (t) {
			if (e !== this.generation) return;
			this.status = "error", this.error = t.message, this.emit();
		}
	}
	disconnect(e = !0) {
		e && this.generation++, this.unsub?.(), this.unsub = null;
	}
}, ta = "decor-scheduler-panel", $ = class extends C {
	constructor(...e) {
		super(...e), this.narrow = !1, this.route = {
			prefix: "/decor-scheduler",
			path: ""
		}, this.wide = !1, this.version = 0, this.toasts = [], this.tourOpen = !1, this.deviceTarget = null, this.demo = !1, this.clock = Date.now(), this.clocked = null, this.dirty = !1, this.toastId = 0, this.wasConnected = !0, this.tourChecked = !1, this.beforeUnload = (e) => {
			this.dirty && e.preventDefault();
		}, this.onPop = () => {
			if (!(this.dirty || this.kept)) return;
			let e = location.pathname, t = this.pendingEditorPath || this.kept?.path || "";
			t && e !== t && (qi(t), this.dialogs?.openDiscard(() => this.leave(() => qi(e))));
		}, this.pendingEditorPath = "", this.kept = null, this.leaving = !1, this.lastEditorPath = "";
	}
	static {
		this.styles = [A, c`
      :host {
        display: block;
        /* ha-panel-custom has auto height and pads the panel by the safe area (status and gesture bar, e.g. in the
           Companion app). Subtract it, otherwise the bottom navigation sits below the screen edge.
           Keep scrolling inside main. */
        --ds-safe-y: calc(var(--safe-area-inset-top, 0px) + var(--safe-area-inset-bottom, 0px));
        height: calc(100vh - var(--ds-safe-y));
        height: calc(100dvh - var(--ds-safe-y));
        max-height: 100%;
        background: var(--ds-bg);
      }
      .shell {
        display: flex;
        flex-direction: column;
        height: 100%;
        min-height: 0;
        container-type: inline-size;
      }
      header.top {
        display: flex;
        align-items: center;
        gap: 4px;
        padding: 6px 8px;
        background: var(--ds-card);
        border-bottom: 1px solid var(--ds-line);
        min-height: 60px;
        flex: none;
      }
      header .title {
        font-size: 1.375rem;
        font-weight: 700;
        margin-inline-end: 4px;
        flex: 0 1 auto;
        min-width: 0;
      }
      .tabs {
        display: none;
        gap: 4px;
      }
      .tabs button {
        all: unset;
        cursor: pointer;
        min-height: 48px;
        padding: 0 14px;
        display: inline-flex;
        align-items: center;
        font-weight: 600;
        color: var(--ds-text2);
        border-bottom: 3px solid transparent;
        box-sizing: border-box;
      }
      .tabs button[aria-current="page"] {
        color: var(--ds-accent);
        border-bottom-color: var(--ds-accent);
      }
      .tabs button:focus-visible {
        outline: 2px solid var(--ds-accent);
      }
      .chip {
        min-height: 48px;
        padding: 0 12px;
        border-radius: 24px;
        border: 0;
        background: var(--ds-surface);
        color: var(--ds-text);
        font-weight: 600;
        display: inline-flex;
        align-items: center;
        gap: 8px;
        white-space: nowrap;
      }
      /* Schmales Handy: mit „?“ und ⋮ reicht der Platz nicht für Titel und Chip-Text – Chip zeigt nur Punkt/Symbol (Name per aria-label) */
      @container (max-width: 380px) {
        .chip .chiptext {
          display: none;
        }
        .chip {
          min-width: 48px;
          justify-content: center;
        }
      }
      /* In diesen Sprachen ist der Titel so lang, dass das auch auf breiteren Handys gilt */
      @container (max-width: 460px) {
        .chip:is(:lang(es), :lang(it), :lang(pl), :lang(pt)) {
          min-width: 48px;
          justify-content: center;
        }
        .chip:is(:lang(es), :lang(it), :lang(pl), :lang(pt)) .chiptext {
          display: none;
        }
      }
      @container (max-width: 340px) {
        header .title {
          font-size: 1.0625rem;
        }
      }
      .chip.paused {
        background: var(--ds-warn-soft);
        color: var(--ds-warn);
      }
      .chip i {
        width: 10px;
        height: 10px;
        border-radius: 50%;
        background: var(--ds-ok);
      }
      @media (forced-colors: active) {
        .chip i {
          forced-color-adjust: none;
          background: ButtonText;
        }
      }
      main {
        flex: 1 1 auto;
        overflow: auto;
        min-height: 0;
        position: relative;
      }
      nav.bottom {
        display: flex;
        flex: none;
        background: var(--ds-card);
        border-top: 1px solid var(--ds-line);
      }
      nav.bottom button {
        all: unset;
        flex: 1 1 0;
        min-height: 56px;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 2px;
        font-size: 0.75rem;
        font-weight: 600;
        color: var(--ds-text2);
        cursor: pointer;
        box-sizing: border-box;
      }
      nav.bottom button[aria-current="page"] {
        color: var(--ds-accent);
      }
      nav.bottom button:focus-visible {
        outline: 2px solid var(--ds-accent);
        outline-offset: -4px;
      }
      nav.bottom .pillbg {
        display: grid; /* sonst zählt die Zeilenhöhe mit und die Fläche stößt oben an */
        padding: 2px 18px;
        border-radius: 14px;
      }
      nav.bottom [aria-current="page"] .pillbg {
        background: var(--ds-accent-soft);
      }
      .sun {
        display: none;
        align-items: center;
        gap: 10px;
        font-size: 0.8125rem;
        color: var(--ds-text2);
      }
      .searchfield {
        display: none;
      }
      :host([wide]) .tabs,
      :host([wide]) .sun,
      :host([wide]) .searchfield {
        display: flex;
      }
      :host([wide]) nav.bottom {
        display: none;
      }
      :host([wide]) header.top {
        padding-inline: 16px;
      }
      :host([wide]) .searchfield {
        margin-inline: 8px;
      }
      .sun {
        white-space: nowrap;
        font-variant-numeric: tabular-nums;
        gap: 14px;
        margin-inline: auto;
      }
      .searchfield button {
        all: unset;
        cursor: pointer;
        min-height: 48px;
        padding: 0 16px;
        border: 1px solid var(--ds-line);
        border-radius: 24px;
        display: inline-flex;
        align-items: center;
        gap: 8px;
        color: var(--ds-text2);
        min-width: clamp(9rem, 15vw, 14rem);
        box-sizing: border-box;
      }
      .toasts {
        position: fixed;
        inset-inline: 12px;
        bottom: calc(76px + var(--safe-area-inset-bottom, 0px));
        display: flex;
        flex-direction: column;
        gap: 8px;
        align-items: center;
        z-index: 60;
        pointer-events: none;
      }
      :host([wide]) .toasts {
        bottom: 24px;
      }
      .toast {
        background: var(--ds-text);
        color: var(--ds-on-text);
        padding: 12px 18px;
        border-radius: var(--ds-radius-in);
        max-width: 560px;
        box-shadow: 0 6px 20px rgb(0 0 0 / 0.3);
      }
      .toast.error {
        background: var(--ds-error);
        color: var(--ds-on-accent);
      }
      .center {
        padding: 48px 24px;
        text-align: center;
        display: flex;
        flex-direction: column;
        gap: 12px;
        align-items: center;
      }
      .demo {
        background: var(--ds-accent);
        color: var(--ds-on-accent);
        text-align: center;
        font-weight: 700;
        padding: 6px 12px;
        font-size: 0.8125rem;
      }
    `];
	}
	connectedCallback() {
		super.connectedCallback(), this.ro = new ResizeObserver((e) => {
			let t = e[0]?.contentRect.width ?? this.clientWidth;
			this.wide = t >= 1100;
		}), this.ro.observe(this), window.addEventListener("beforeunload", this.beforeUnload), window.addEventListener("popstate", this.onPop), this.clockTimer = setInterval(() => this.clock = Date.now(), 2e4);
	}
	disconnectedCallback() {
		clearInterval(this.clockTimer), this.ro?.disconnect(), this.unsubStore?.(), this.store?.disconnect(), this.store = void 0, window.removeEventListener("beforeunload", this.beforeUnload), window.removeEventListener("popstate", this.onPop), super.disconnectedCallback();
	}
	leave(e) {
		this.leaving = !0, this.kept = null, e(), setTimeout(() => {
			this.leaving = !1, this.kept = null, this.dirty || (this.pendingEditorPath = "");
		}, 500);
	}
	willUpdate(e) {
		if (e.has("hass") && this.hass?.user?.is_admin) {
			if (!this.store) this.store = new ea(this.hass), this.unsubStore = this.store.onChange(() => this.version += 1), this.store.connect();
			else {
				this.store.setHass(this.hass);
				let e = this.hass.connected !== !1;
				e && !this.wasConnected && this.store.connect(), this.wasConnected = e;
			}
		}
	}
	shouldUpdate(e) {
		if (e.size === 1 && e.has("hass")) {
			let t = e.get("hass");
			return !t || t.language !== this.hass.language || t.connected !== this.hass.connected || t.user?.id !== this.hass.user?.id || t.themes?.darkMode !== this.hass.themes?.darkMode;
		}
		return !0;
	}
	fmt() {
		let e = this.hass.locale?.time_format;
		return {
			lang: Gi(this.hass.language),
			tz: this.hass.config?.time_zone,
			hour12: e === "12" || e !== "24" && void 0
		};
	}
	currentRoute() {
		return Yi(this.route.path);
	}
	withClock(e) {
		let t = Math.floor(this.clock / 6e4);
		if (Date.parse(e.now) >= this.clock - 6e4) return e;
		if (this.clocked?.base === e && this.clocked.minute === t) return this.clocked.state;
		let n = {
			...e,
			now: new Date(this.clock).toISOString()
		};
		return this.clocked = {
			base: e,
			minute: t,
			state: n
		}, n;
	}
	makeCtx() {
		let e = this.store;
		if (!e?.state) return null;
		let t = this.fmt(), n = Ki(this.hass.language), r = this.withClock(e.state), i = this.demo ? di(r, r.now) : r, a = this.demo ? na(e, () => this.toast(n("tour.demo_note"))) : e.api;
		return {
			t: n,
			fmt: t,
			today: F(i.now, t),
			hass: this.hass,
			api: a,
			state: i,
			narrow: !this.wide,
			userId: this.hass.user?.id ?? "",
			go: (e, t) => this.go(e, t),
			openDevice: (e, t) => this.deviceTarget = {
				entityId: e,
				groupId: t
			},
			toast: (e, t) => this.toast(e, t),
			run: async (e, t) => {
				try {
					let n = await e;
					return t && this.toast(t), n;
				} catch (e) {
					let t = e, r = `error.${t.code ?? "error"}`, i = n(r), a = t.code === "device_conflict" && t.message ? ` (${t.message})` : "";
					this.toast(i === r ? n("error.error") : i + a, "error");
					return;
				}
			},
			openSheet: (e) => e === "tour" ? this.tourOpen = !0 : this.dialogs?.open(e),
			seasonDialog: (e, t) => void this.dialogs?.openSeason(e, t),
			release: (e) => this.dialogs?.openRelease(e) ?? Promise.resolve(!1),
			dirty: {
				set: (e) => {
					this.dirty = e, e && location.pathname.includes("/group/") ? (this.pendingEditorPath = location.pathname, this.lastEditorPath = location.pathname) : this.kept || (this.pendingEditorPath = "");
				},
				keep: (e) => {
					!this.leaving && this.lastEditorPath && (this.kept = {
						...e,
						path: this.lastEditorPath
					});
				},
				take: (e) => {
					let t = this.kept;
					return !t || t.groupId !== e ? null : (this.kept = null, t);
				}
			}
		};
	}
	toast(e, t = "info") {
		let n = ++this.toastId;
		this.toasts = [...this.toasts, {
			id: n,
			text: e,
			kind: t
		}], setTimeout(() => this.toasts = this.toasts.filter((e) => e.id !== n), t === "error" ? 7e3 : 3500);
	}
	closeDevice() {
		this.deviceTarget = null, this.currentRoute().view === "device" && this.go({ view: "search" }, { replace: !0 });
	}
	go(e, t = {}) {
		let n = () => qi(Xi(this.route.prefix || "/decor-scheduler", e), t);
		this.dirty && this.currentRoute().view === "group" ? this.dialogs?.openDiscard(() => this.leave(n)) : n();
	}
	updated() {
		let e = this.makeCtx();
		e && !this.tourChecked && !this.demo && (this.tourChecked = !0, e.api.tour().then((e) => {
			e.seen || (this.tourOpen = !0);
		}).catch(() => void 0));
		let t = this.currentRoute(), n = this.shadowRoot?.querySelector("ds-group-editor");
		n && t.view === "group" && t.id && n.setGroup(t.id);
	}
	tabs() {
		return [
			{
				view: "overview",
				icon: "overview",
				key: "nav.overview"
			},
			{
				view: "groups",
				icon: "group",
				key: "nav.groups"
			},
			{
				view: "search",
				icon: "search",
				key: "nav.search"
			},
			{
				view: "history",
				icon: "history",
				key: "nav.history"
			}
		];
	}
	render() {
		if (!this.hass) return b;
		let e = Ki(this.hass.language), t = this.store;
		if (!this.hass.user?.is_admin) return v`<div class="center"><h2>${e("panel.admin_only")}</h2></div>`;
		if (!t || t.status === "loading") return v`<div class="center"><p class="muted">${e("common.loading")}</p></div>`;
		if (t.status === "error" || !t.state) return v`<div class="center"><h2>${e("panel.error")}</h2><p class="muted wrap">${t.error}</p><button class="btn primary" @click=${() => void t.connect()}>${e("panel.retry")}</button></div>`;
		let n = this.makeCtx();
		if (!n) return b;
		let r = this.currentRoute(), i = r.view === "group" ? "groups" : r.view === "device" ? "search" : r.view, a = n.state.master;
		return v`<div class="shell" lang=${Gi(this.hass.language) === "pseudo" ? "en" : Gi(this.hass.language)}>
      ${this.demo ? v`<div class="demo">${e("tour.demo_banner")}</div>` : b}
      <header class="top">
        ${this.wide ? b : v`<button class="icon-btn" aria-label=${e("panel.menu")} @click=${(e) => Ji(e.currentTarget)}>${k("menu")}</button>`}
        <span class="title">${e("panel.title")}</span>
        <nav class="tabs" aria-label=${e("panel.title")}>
          ${this.tabs().map((t) => v`<button aria-current=${i === t.view ? "page" : "false"} data-tour=${`nav-${t.view}`} @click=${() => this.go({ view: t.view })}>${e(t.key)}</button>`)}
        </nav>
        <span class="grow" style="flex:1 1 auto"></span>
        <span class="sun">${this.sunText(e)}</span>
        <span class="searchfield"><button @click=${() => this.go({ view: "search" })}>${k("search", !0)}${e("search.short")}</button></span>
        <button class="chip ${a ? "" : "paused"}" data-tour="master" @click=${() => n.openSheet("master")} aria-label=${e("master.title")}>
          ${a ? v`<i></i><span class="chiptext">${e("master.running")}</span>` : v`${k("pause", !0)}<span class="chiptext">${e("master.paused")}</span>`}
        </button>
        <button class="icon-btn" data-tour="help" data-action="help" aria-label=${e("settings.tour")} @click=${() => this.tourOpen = !0}>${k("help")}</button>
        <button class="icon-btn" data-action="settings" data-tour="settings" aria-label=${e("settings.title")} @click=${() => n.openSheet("settings")}>${k("more")}</button>
      </header>
      <main>${this.view(n, r)}</main>
      <nav class="bottom" aria-label=${e("panel.title")}>
        ${this.tabs().map((t) => v`<button aria-current=${i === t.view ? "page" : "false"} data-tour=${`nav-${t.view}`} @click=${() => this.go({ view: t.view })}>
            <span class="pillbg">${k(t.icon)}</span><span>${e(t.key)}</span>
          </button>`)}
      </nav>
    </div>
    <ds-dialogs .ctx=${n}></ds-dialogs>
    <ds-device-sheet .ctx=${n} .target=${this.deviceTarget} @device-closed=${() => this.closeDevice()}></ds-device-sheet>
    ${this.tourOpen ? v`<ds-tour
          .ctx=${n}
          .host=${this}
          .goTo=${(e) => this.tourGo(n, e)}
          .onFinish=${() => this.endTour()}
        ></ds-tour>` : b}
    <div class="toasts" role="status" aria-live="polite">${this.toasts.map((e) => v`<div class="toast ${e.kind}">${e.text}</div>`)}</div>`;
	}
	view(e, t) {
		switch (t.view) {
			case "groups": return v`<ds-groups .ctx=${e} ?wide=${this.wide}></ds-groups>`;
			case "search": return v`<ds-search .ctx=${e}></ds-search>`;
			case "history": return v`<ds-history .ctx=${e}></ds-history>`;
			case "group": return v`<ds-group-editor .ctx=${e}></ds-group-editor>`;
			case "device": return queueMicrotask(() => {
				t.id && !this.deviceTarget && (this.deviceTarget = { entityId: t.id });
			}), v`<ds-search .ctx=${e}></ds-search>`;
			default: return v`<ds-overview .ctx=${e}></ds-overview>`;
		}
	}
	sunText(e) {
		let t = this.hass.states["sun.sun"], n = this.fmt(), r = t?.attributes?.next_rising, i = t?.attributes?.next_setting;
		return !r || !i ? "" : v`<span title=${e("edge.sunrise")}>☀ ↑ ${N(r, n)}</span>
      <span title=${e("edge.sunset")}>☀ ↓ ${N(i, n)}</span>`;
	}
	tourGo(e, t) {
		let n = this.store?.state;
		n && Object.keys(n.groups).length !== 0 || this.demo || (this.demo = !0);
		let r = fi(t, this.demo, n);
		qi(Xi(this.route.prefix || "/decor-scheduler", r));
	}
	endTour() {
		this.tourOpen = !1, this.demo && (this.demo = !1, qi(Xi(this.route.prefix || "/decor-scheduler", { view: "overview" })));
	}
};
D([T({ attribute: !1 })], $.prototype, "hass", void 0), D([T({
	type: Boolean,
	reflect: !0
})], $.prototype, "narrow", void 0), D([T({ attribute: !1 })], $.prototype, "route", void 0), D([T({ attribute: !1 })], $.prototype, "panel", void 0), D([T({
	type: Boolean,
	reflect: !0
})], $.prototype, "wide", void 0), D([E()], $.prototype, "version", void 0), D([E()], $.prototype, "toasts", void 0), D([E()], $.prototype, "tourOpen", void 0), D([E()], $.prototype, "deviceTarget", void 0), D([E()], $.prototype, "demo", void 0), D([E()], $.prototype, "clock", void 0), D([Je("ds-dialogs")], $.prototype, "dialogs", void 0), $ = D([w(ta)], $);
function na(e, t) {
	return new Proxy(e.api, { get(e, n, r) {
		let i = Reflect.get(e, n, r);
		return typeof i == "function" ? n === "tour" || n === "setHass" ? i.bind(e) : async () => {
			[
				"search",
				"explain",
				"deviceHistory",
				"history",
				"preview",
				"validate",
				"state"
			].includes(String(n)) || t();
		} : i;
	} });
}
export { $ as DecorSchedulerPanel };
