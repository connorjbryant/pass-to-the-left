jQuery(function($){

    let rafId = null;
    let lastTime = 0;
    let isRunning = false;

    let currentVal = 0;
    let direction = 1; // 1 is right and -1 is left
    let randomNum = 0;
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

    function initBars(group){
        randomNum = getRandomTarget();
        let winEnd = randomNum + winMargin;

        const p2 = group.find(".progressbar2");
        if(!p2.find(".lose-img").length){
            p2.append('<img class="lose-img" src="./img/lose-image.png" alt="">');
        }
        if(!p2.find(".win-zone").length){
            p2.append('<img class="win-zone" src="./img/win-image.png" alt="">');
        }

        group.find(".progressbar").progressbar({ value: 0 });
        p2.progressbar({ value: randomNum }).css({
            "--win-start": randomNum + "%",
            "--win-end": winEnd + "%"
        });
    }

    initBars($(".group").first());

    function startLoop(group){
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

    function stopLoop(){
        if (!isRunning) return;
        isRunning = false;

        if(rafId){
            cancelAnimationFrame(rafId);
            rafId = null;
        }

        if (activeGroup){
            activeGroup.find(".progressbar").addClass("is-stopped");
        }
        
        const winStart = randomNum;
        const winEnd = randomNum + winMargin;
        const won = currentVal >= winStart && currentVal <= winEnd;

        if (won){
            alert("winner");
            const newGroup = $(".group").first().clone();
            newGroup.find(".progressbar, .progressbar2").removeClass("ui-progressbar ui-widget ui-widget-content ui-corner-all is-reversing")
            .removeAttr("role aria-valuemin aria-valuemax aria-valuenow").empty();

            newGroup.find(".js-start").show();
            newGroup.insertAfter(".group:last");
            initBars(newGroup);
        } else {
            alert("loser");
            $(".group").last().find(".js-start").show();
        }
    }

    $(document).on("click", ".js-start", function(e){
        e.stopPropagation();
        if (isRunning) return;
        let currentGroup = $(this).closest(".group");
        $(this).hide();
        startLoop(currentGroup);
    });

    $(document).on("click", function(e){
        if ($(e.target).closest(".js-start").length) return;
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