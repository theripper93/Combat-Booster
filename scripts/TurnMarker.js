class TurnMarker {
    constructor() {
        if (canvas.tokens[this.containerName] && !canvas.tokens[this.containerName].container.destroyed) canvas.tokens[this.containerName].Destroy(true);
        this.token;
        this.container = new PIXI.Container();
        if (this.filter) this.container.filters = [this.filter];
        this.markerAbove = game.settings.get("combatbooster", "markerAbove");
        this.targetAbove = false;
        this.img = this.markerImg;
        this.speed = game.settings.get("combatbooster", "markerSpeed") / 10;
        this.scale = game.settings.get("combatbooster", "markerScale");
        this.alpha = game.settings.get("combatbooster", "markerAlpha");
        this.ignoreScale = game.settings.get("combatbooster", "markerIgnoreScale");
        let video = this.img.endsWith("webm") ? document.createElement("video") : null;
        if (video) {
            video.crossOrigin = "anonymous";
            video.muted = true;
            video.src = this.img;
            video.loop = true;
            video.muted = true;
        }
        this.sprite = PIXI.Sprite.from(video ?? this.img);
        this.sprite.alpha = this.alpha;
        this.sprite.width = 400;
        this.sprite.height = 400;
        this.baseScale = this.sprite.scale.x;
        this.sprite.anchor.set(0.5, 0.5);
        this.container.addChild(this.sprite);
        Object.defineProperty(this.container, "visible", {
            get() {
                return game.combat?.started;
            },
        });
        this.setGlobal();
        this.setAnimation();
        this.MoveToCombatant();
    }

    setAnimation() {
        let _this = this;
        function Animate(dt) {
            if (_this.sprite._destroyed || !_this.sprite) {
                canvas.app.ticker.remove(Animate);
                if (!_this.sprite.reallyDestroy) new _this.TM_Class();
            } else {
                if (_this.container.visible) {
                    _this.sprite.rotation += 0.01 * _this.speed * dt;
                }
            }
        }
        canvas.app.ticker.add(Animate);
    }

    get filter() {}

    get markerImg() {
        return game.settings.get("combatbooster", "markerPath");
    }

    get TM_Class() {
        return TurnMarker;
    }

    get containerName() {
        return "CBTurnMarker";
    }

    setGlobal() {
        this.container.name = this.containerName;
        canvas.tokens.CBTurnMarker = this;
    }

    Move(token) {
        this.token = token;
        if (!token) return;
        this.markerAbove ? token.addChild(this.container) : token.addChildAt(this.container, 0);
        this.Update();
    }

    Destroy(reallyDestroy) {
        this.sprite.reallyDestroy = reallyDestroy;
        this.sprite.destroy();
        this.container.destroy();
        canvas.tokens[this.containerName] = null;
    }

    Update() {
        if (this.container._destroyed) return;
        this.container.x = this.token.w / 2;
        this.container.y = this.token.h / 2;
        const size = canvas.dimensions.size * 1.4 * this.scale * this.tokenScale;
        this.sprite.width = this.sprite.height = size;
    }

    MoveToCombatant() {
        if (this.container.destroyed) return;
        const token = canvas.tokens.get(game.combat?.combatant?.token?.id);
        if (token && this.id !== token.id) {
            this.Move(token);
        } else if (!token) {
            this.Destroy(true);
        }
    }

    get tokenScale() {
        const { document, mesh, ring } = this.token;
        const size = Math.max(document.width, document.height);
        if (this.ignoreScale) return size;

        const { fit, scaleX, scaleY } = document.texture;
        const fallback = size * (Math.abs(scaleX) + Math.abs(scaleY)) / 2;
        if (!mesh?.texture?.valid || !mesh.width || !mesh.height) return fallback;

        const { width, height } = document.getSize();
        let sx = width / mesh.texture.width;
        let sy = height / mesh.texture.height;
        if (fit === "contain") sx = sy = Math.min(sx, sy);
        else if (fit === "cover") sx = sy = Math.max(sx, sy);
        else if (fit === "width") sy = sx;
        else if (fit === "height") sx = sy;

        const adjustment = this.token.hasDynamicRing && CONFIG.Token.ring.isGridFitMode ? ring.subjectScaleAdjustment : 1;
        return size * (Math.abs(mesh.scale.x / sx) + Math.abs(mesh.scale.y / sy)) / (2 * adjustment);
    }

    get tokenId() {
        return this.token?.id;
    }
}

class NextTurnMarker extends TurnMarker {
    constructor() {
        super();
        this.container.alpha = 0.5;
    }

    setGlobal() {
        this.container.name = this.containerName;
        canvas.tokens.CBNextTurnMarker = this;
    }

    get filter() {
        const colormatrix = new PIXI.filters.ColorMatrixFilter();
        colormatrix.sepia();
        return colormatrix;
    }

    get containerName() {
        return "CBNextTurnMarker";
    }

    get TM_Class() {
        return NextTurnMarker;
    }
    MoveToCombatant() {
        if (this.container.destroyed) return;
        const combat = game.combat;
        if (!combat) return this.Destroy(true);

        const skip = combat.settings.skipDefeated;
        let next = null;
        const turn = combat.turn ?? -1;
        const combatantsCount = combat.turns.length;
        const doubleCombatantsArray = [...combat.turns, ...combat.turns];
        if (skip) {
            for (let i = turn + 1; i < combatantsCount * 2; i++) {
                if (!doubleCombatantsArray[i].defeated) {
                    next = i;
                    break;
                }
            }
        } else {
            next = turn + 1;
        }

        next = next % combatantsCount;

        const token = combat.turns[next]?.token?.object;
        if (token && this.id !== token.id) {
            this.Move(token);
        } else if (!token) {
            this.Destroy(true);
        }
    }
}

class StartTurnMarker extends TurnMarker {
    constructor() {
        super();
        if (this.container.destroyed) return;
        this.container.alpha = 0.5;
        Object.defineProperty(this.container, "visible", {
            get: () => game.combat?.started && this._visible,
        });
    }

    get markerImg() {
        return game.settings.get("combatbooster", "startMarkerPath");
    }

    setGlobal() {
        this.container.name = this.containerName;
        canvas.tokens.CBStartTurnMarker = this;
    }

    setAnimation() {
        let _this = this;
        function Animate() {
            if (_this.sprite._destroyed || !_this.sprite) {
                canvas.app.ticker.remove(Animate);
                if (!_this.sprite.reallyDestroy) {
                    const marker = new StartTurnMarker();
                    if (marker.token && marker.token === _this.token) {
                        marker._currentPosition = _this._currentPosition;
                        marker._visible = _this._visible;
                        marker.Update();
                    }
                }
            }
        }
        canvas.app.ticker.add(Animate);
    }

    Move(token) {
        this.token = token;
        if (!token) return;
        if (this.container.parent !== canvas.primary) canvas.primary.addChild(this.container);
        const { x, y } = token.center;
        this._currentPosition = { x, y };
        this._visible = token.isVisible;
        this.Update();
    }

    Update() {
        super.Update();
        this.container.position.copyFrom(this._currentPosition);
    }

    get containerName() {
        return "CBStartTurnMarker";
    }
}
