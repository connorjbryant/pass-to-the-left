jQuery(function($){

    let rafId = null;
    let lastTime = 0;
    let isRunning = false;
    let isAdvancing = false;
    let activeGroup = null;

    let currentVal = 0;
    let direction = 1; // 1 is right and -1 is left
    let currentWinStart = 0;
    let currentWinEnd = 0;
    let winMargin = 15;
    let speedPerSec = 35;

    function getRandomTarget(){
        let minStart = 10;
        let maxStart = 95 - winMargin;
        return Math.floor(Math.random() * (maxStart - minStart + 1)) + minStart;
    }

    function setIndicatorPosition(bar, val){
        bar.find(".ui-progressbar-value").css({display: "block", "width": val + "%"});
    }

    function buildWinSegments(p2, winStart, winEnd){
        p2.find(".win-segment").remove();

        const stepSize = 15;
        const ranges = [];

        for (let left = 0; left < winEnd; left += stepSize){
            const right = Math.min(left + stepSize, winEnd);
            ranges.push({ left, right });
        }

        if (ranges.length < 2){
            const effectiveEnd = Math.max(winEnd, 30);
            const mid = effectiveEnd / 2;
            ranges.length = 0;
            ranges.push({ left: 0, right: mid });
            ranges.push({ left: mid, right: effectiveEnd });
        }

        ranges.forEach(({ left, right }) => {
            const width = right - left;
            const isWinZone = left >= winStart;

            const seg = $('<div class="win-segment"></div>').css({
                left: left + "%",
                width: width + "%"
            });

            if (isWinZone){
                seg.addClass("is-win-target");
            }

            p2.append(seg);
        });
    }

    function snapWinRangeToTiles(p2, winStartPct, winMarginPct, tileWidthPx){
        const barWidthPx = p2.width();
        if (!barWidthPx || !tileWidthPx){
            return {
                startPct: winStartPct,
                endPct: Math.min(100, winStartPct + winMarginPct)
            };
        }

        const tilePct = (tileWidthPx / barWidthPx) * 100;
        const minTiles = Math.max(1, Math.round(winMarginPct / tilePct));
        const maxStartTile = Math.max(1, Math.floor(95 / tilePct) - minTiles);
        const startTile = Math.floor(Math.random() * (maxStartTile + 1));
        const startPct = Math.min(85, Math.max(5, startTile * tilePct));
        const endPct = Math.min(100, startPct + (minTiles * tilePct));
        return { startPct, endPct };
    }

    function initBars(group){
        const p2 = group.find(".progressbar2");
        if(!p2.find(".lose-img").length){
            p2.append('<div class="lose-img"></div>');
        }
        if(!p2.find(".win-zone").length){
            p2.append('<div class="win-zone"></div>');
        }

        const rawStart = getRandomTarget();
        const snapped = snapWinRangeToTiles(p2, rawStart, winMargin, 192);
        
        currentWinStart = snapped.startPct;
        currentWinEnd = snapped.endPct;

        buildWinSegments(p2, currentWinStart, currentWinEnd);

        group.find(".progressbar").progressbar({ value: 0 });
        p2.removeClass("is-won").progressbar({ value: currentWinStart }).css({
            "--win-start": currentWinStart + "%",
            "--win-end": currentWinEnd + "%"
        });
    }

    initBars($(".group").first());

    function startLoop(group){
        if (isRunning || isAdvancing) return;
        activeGroup = group;
        const bar = group.find(".progressbar");
        currentVal = 0;
        direction = 1;
        isRunning = true;
        lastTime = performance.now();
        bar.removeClass("is-reversing is-stopped");
        setIndicatorPosition(bar, currentVal);

        if (rafId) cancelAnimationFrame(rafId);

        function tick(now){
            if (!isRunning) return;

            const dt = (now - lastTime) / 1000; //seconds elapsed
            lastTime = now;

            currentVal += direction * speedPerSec * dt;

            if (currentVal >= 100){
                currentVal = 100;
                direction = -1;
                bar.addClass("is-reversing");
            } else if (currentVal <= 0) {
                currentVal = 0;
                direction = 1;
                bar.removeClass("is-reversing");
            }

            setIndicatorPosition(bar, currentVal);
            rafId = requestAnimationFrame(tick);
        }

        rafId = requestAnimationFrame(tick);
    }

    let revealTimers = [];

    function clearRevealTimers(group){
        revealTimers.forEach(id => clearTimeout(id));
        revealTimers = [];
        if(group){
            group.find(".progressbar2").removeClass("is-won");
            group.find(".win-segment").removeClass("is-gif-active is-gif-final");
        }
    }

    function stopLoop(){
        if (!isRunning || isAdvancing) return;
        isRunning = false;

        if(rafId){
            cancelAnimationFrame(rafId);
            rafId = null;
        }

        if (activeGroup){
            activeGroup.find(".progressbar").addClass("is-stopped");
        }
        
        const won = currentVal >= currentWinStart && currentVal <= currentWinEnd;

        if (won){
            isAdvancing = true;
            const currentGroup = activeGroup || $(".group").last();
            const p2 = currentGroup.find(".progressbar2");
            clearRevealTimers(currentGroup);
            p2.addClass("is-won");

            const segments = p2.find(".win-segment");
            const orderedIndices = [];
            for (let i = segments.length - 1; i >= 0; i--){
                orderedIndices.push(i);
            }

            const lastStepIdx = orderedIndices.length - 1;
            const tileWidthPx = 288;
            orderedIndices.forEach((segIndex, stepIdx) => {
                const timerId = setTimeout(() => {
                    const foundSeg = p2.find(".win-segment").eq(segIndex);

                    if (stepIdx === 0 && foundSeg.outerWidth() < tileWidthPx){
                        return;
                    }

                    foundSeg.addClass("is-gif-active");

                    if(stepIdx === lastStepIdx){
                        foundSeg.addClass("is-gif-final");
                    }
                }, 500 * stepIdx);

                revealTimers.push(timerId);
            });

            const totalDelay = 500 * orderedIndices.length + 400;
            // alert("winner");
            setTimeout(() => {
                const newGroup = $(".group").first().clone();
                newGroup.find(".progressbar, .progressbar2").removeClass("ui-progressbar ui-widget ui-widget-content ui-corner-all is-reversing is-stopped is-won")
                .removeAttr("role aria-valuemin aria-valuemax aria-valuenow").empty();

                newGroup.find(".js-start").show();
                newGroup.insertAfter(".group:last");
                initBars(newGroup);
                isAdvancing = false;
            }, totalDelay);
        } else {
            alert("loser");
            $(".group").last().find(".js-start").show();
        }
    }

    $(document).on("click", ".js-start", function(e){
        e.preventDefault();
        e.stopPropagation();
        if (isRunning || isAdvancing) return;
        let currentGroup = $(this).closest(".group");
        $(this).hide();
        startLoop(currentGroup);
    });

    $(document).on("click", function(e){
        if ($(e.target).closest(".js-start").length) return;
        if (!isRunning || isAdvancing) return;
        stopLoop();
    });

    $(document).on("keydown", function(e){
        if (e.repeat) return;
        if (e.key === " " || e.code === "Space" || e.key === "Enter"){
            if (isRunning){
                e.preventDefault();
                stopLoop();
            }
        }
    });

});