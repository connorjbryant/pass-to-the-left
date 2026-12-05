jQuery(function($){

    const loseImage = "img/lose-image.png";
    const winImage = "img/win-image.png";
    const revealImage = "img/200.gif";
    const finalImage = "img/chef.gif";
    const tileAspectRatio = 1.5; // Should be actual width of lose-image.png divided by its height

    [loseImage, winImage, revealImage, finalImage].forEach(src => {
        const img = new Image();
        img.src = src;
    });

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

    $("#dialog").dialog({
        modal: true,
        resizable: false,
        draggable: false,
        closeOnEscape: false,
        width: "100%",
        classes: {
            "ui-dialog": "game-dialog"
        }
    });

    function setIndicatorPosition(bar, val){
        bar.find(".ui-progressbar-value").css({display: "block", "width": val + "%"});
    }

    function updateWinRange(p2){
        const winningTiles = p2.find(".is-win-target");

        if(!winningTiles.length) return;

        const firstRect = winningTiles.first().get(0).getBoundingClientRect();

        const lastRect = winningTiles.last().get(0).getBoundingClientRect();

        const trackRect = p2.find(".tile-track").get(0).getBoundingClientRect();

        currentWinStart = (
            (firstRect.left - trackRect.left) / trackRect.width
        ) * 100;

        currentWinEnd = (
            (lastRect.right - trackRect.left) / trackRect.width
        ) * 100;
    }

    function buildTiles(p2){
        p2.find(".tile-track").remove();

        const barWidth = p2.width();
        const barHeight = p2.height();

        const tileWidth = barHeight * tileAspectRatio;
        const tileCount = Math.max(3, Math.floor(barWidth / tileWidth));
        const track = $('<div class="tile-track"></div>');

        p2.append(track);

        // Create individual images
        for(let i = 0; i < tileCount; i++){
            const tile = $('<div class="game-tile"></div>');

            const img = $("<img>", {
                src: loseImage,
                alt: ""
            })

            tile.append(img);
            track.append(tile);
        }

        const tiles = track.find(".game-tile");

        // Determine number of tiles should be winners
        const winTileCount = Math.min(tileCount - 1, Math.max(1, Math.round(tileCount * winMargin / 100)));

        const minWinIndex = 1;
        const maxWinIndex = tiles.length - winTileCount;

        // Randomly select first winning tile
        const firstWinIndex = minWinIndex + Math.floor(
            Math.random() * (maxWinIndex - minWinIndex + 1)
        );

        const lastWinIndex = firstWinIndex + winTileCount - 1;

        // Change images inside winning range
        tiles.slice(firstWinIndex, lastWinIndex + 1).addClass("is-win-target").find("img").attr('src', winImage);

        // Get rendered positions
        updateWinRange(p2);
    }

    function initBars(group){
        const p2 = group.find(".progressbar2");
        
        group.find(".progressbar").progressbar({
            value: 0
        });

        p2.removeClass("is-won").progressbar({
            value: 0
        });

        buildTiles(p2);

        p2.progressbar("value", currentWinStart);
    }

    initBars($(".group").first());

    function startLoop(group){
        if (isRunning || isAdvancing) return;
        activeGroup = group;
        updateWinRange(group.find(".progressbar2"));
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
            group.find(".game-tile").each(function(){
                const tile = $(this);

                tile.find("img").attr(
                    "src",
                    tile.hasClass("is-win-target") ? winImage : loseImage
                );

                tile.removeClass("is-gif-active is-gif-final");
            })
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

            const tiles = p2.find(".game-tile");

            // Find last image in winning range
            const lastWinIndex = tiles.index(
                tiles.filter(".is-win-target").last()
            );

            // Select every image from winning range back to the beginning in reverse
            const orderedTiles = tiles.slice(0, lastWinIndex + 1).get().reverse();

            orderedTiles.forEach((element, stepIdx) => {
                const timerId = setTimeout(() => {
                    const tile = $(element);

                    const isFinal = stepIdx === orderedTiles.length - 1;

                    tile.addClass("is-gif-active");

                    tile.find("img").attr("src", isFinal ? finalImage : revealImage);

                    if(isFinal){
                        tile.addClass("is-gif-final");
                    }
                }, 500 * stepIdx);

                revealTimers.push(timerId);
            });

            const totalDelay = 500 * orderedTiles.length + 400;

            setTimeout(() => {
                const newGroup = $(".group").first().clone();

                newGroup.find(".progressbar, .progressbar2").removeClass(
                    "ui-progressbar ui-widget " +
                    "ui-widget-content ui-corner-all " +
                    "is-reversing is-stopped is-won"
                ).removeAttr("role aria-valuemin aria-valuemax aria-valuenow").empty();

                newGroup.insertAfter(".group:last");

                initBars(newGroup);

                // Smoothly scroll to newly created group
                $("html, body").animate({
                    scrollTop: newGroup.offset().top
                }, 600).promise().done(function(){
                    isAdvancing = false;

                    $("#dialog").dialog("option", "title", "Next Round");
                    $("#dialog .dialog-heading").text("Great Job!");
                    $("#dialog .dialog-description").text("Get ready for next round");
                    $("#dialog .js-start").text("Continue");
                    $("#dialog").dialog("open");
                });
            }, totalDelay);
            
        } else {
            $("#dialog").dialog("option", "title", "Try Again");
            $("#dialog .dialog-heading").text("Loser");
            $("#dialog .dialog-description").text("You lost");
            $("#dialog .js-start").text("Try Again");
            $("#dialog").dialog("open");
        }
    }

    $(document).on("click", ".js-start", function(e){
        e.preventDefault();
        e.stopPropagation();
        if (isRunning || isAdvancing) return;
        let currentGroup = $(".group").last();
        $("#dialog").dialog("close");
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

    $(window).on("resize", function(){
        const group = activeGroup && isRunning ? activeGroup : $(".group").last();

        updateWinRange(group.find(".progressbar2"));
    });

});