jQuery(function($){

    let score = 0;
    let highScore = Number(localStorage.getItem("pl_high_score")) || 0;
    let gameOver = false;

    let soundEnabled = localStorage.getItem("pl_sound") !== "off";
    $(".js-sound-toggle").text(soundEnabled ? "Sound: On" : "Sound: Off");

    function updateScores(){
        if(score > highScore){
            highScore = score;
            localStorage.setItem("pl_high_score", highScore);
        }
        $(".js-score").text(score);
        $(".js-high-score").text(highScore);
    }
    updateScores();
    const sounds = {
        start: new Audio("audio/start.wav"),
        serve: new Audio("audio/serve.wav"),
        success: new Audio("audio/success.wav"),
        roundComplete: new Audio("audio/round-complete.wav"),
        gameOver: new Audio("audio/game-over.wav")
    };
    Object.values(sounds).forEach(sound => {
        sound.preload = "auto",
        sound.volume = 0.5
    });
    function playSound(name){
        if(!soundEnabled) return;
        const sound = sounds[name];
        if(!sound) return;
        sound.currentTime = 0;
        sound.play().catch(console.warn);
    }
    let targetIndices = [];
    let chosenTables = [];
    let servesPerTable = 1;
    let targetPosition = 0;
    let gameTileCount = 0;
    const loseImage = "img/lose-image.png";
    const winImage = "img/win-image.png";
    const revealImage = "img/200.gif";
    const finalImage = "img/final-image.png";
    const tileAspectRatio = 1.5; // Should be actual width of lose-image.png divided by its height

    [loseImage, winImage, revealImage, finalImage, "img/chef-drop.gif"].forEach(src => {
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
    let winningRanges = [];
    const minTargets = 2;
    const maxTargets = 3;
    const hitPause = 2000;
    const baseSpeed = 35;
    const speedIncrease = 5;
    const maxSpeed = 100;
    let speedPerSec = baseSpeed;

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

    function revealNextTarget(p2){
        if(targetPosition >= targetIndices.length) return;

        p2.find(".game-tile").eq(targetIndices[targetPosition]).removeClass("is-visited").addClass("is-win-target").find("img").attr("src", winImage);

        updateWinRange(p2);
    }

    function updateWinRange(p2){
        winningRanges = [];

        const track = p2.find(".tile-track").get(0);

        if(!track) return;

        const trackRect = track.getBoundingClientRect();

        if(!trackRect.width) return;

        p2.find(".is-win-target:not(.is-visited)").each(function(){
            const rect = this.getBoundingClientRect();

            winningRanges.push({
                element: this,

                start: (
                    (rect.left - trackRect.left) / trackRect.width
                ) * 100,

                end: (
                    (rect.right - trackRect.left) / trackRect.width
                ) * 100
            });
        })
    }

    function buildTiles(p2){
        p2.find(".tile-track").remove();

        targetIndices = [];
        targetPosition = 0;

        const barWidth = p2.width();
        const barHeight = p2.height();

        const tileWidth = barHeight * tileAspectRatio;
        if(gameTileCount === 0){
            gameTileCount = Math.max(
                3, Math.floor(barWidth / tileWidth)
            );
        }
        const tileCount = gameTileCount;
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

        // Select tables only at the beginning of the game
        if(chosenTables.length === 0){
            const availableIndices = [];

            for(let i = 0; i < tiles.length; i++){
                availableIndices.push(i);
            }

            const targetLimit = Math.min(
                maxTargets,
                availableIndices.length
            );

            const targetCount = minTargets + Math.floor(
                Math.random() * (targetLimit - minTargets + 1)
            );

            for(let i = 0; i < targetCount; i++){
                const eligibleIndices = i === 0
                    ? availableIndices.filter(index => index !== 0)
                    : availableIndices;

                const randomIndex = Math.floor(
                    Math.random() * eligibleIndices.length
                );

                const selectedIndex = eligibleIndices[randomIndex];

                availableIndices.splice(
                    availableIndices.indexOf(selectedIndex), 1
                );

                chosenTables.push(selectedIndex);
            }
        }

        // Generate serving sequence for this round
        targetIndices = [];

        for(let i = 0; i < servesPerTable; i++){
            targetIndices.push(...chosenTables);
        }

        // Add one random bonus target after round one
        if(servesPerTable > 1){
            const availableIndices = [];

            for(let i = 0; i < tiles.length; i++){
                availableIndices.push(i);
            }

            // Prefer tables that are not already selected
            const bonusIndices = availableIndices.filter(
                index => !chosenTables.includes(index)
            );

            const candidates = bonusIndices.length ? bonusIndices : availableIndices;

            const bonusIndex = candidates[
                Math.floor(Math.random() * candidates.length)
            ];

            // Find insertion areas without consecutive duplicates
            const validPositions = [];

            for(let i = 1; i <= targetIndices.length; i++){
                if(
                    targetIndices[i - 1] !== bonusIndex &&
                    targetIndices[i] !== bonusIndex
                ) {
                    validPositions.push(i);
                }
            }

            if(validPositions.length){
                const position = validPositions[
                    Math.floor(Math.random() * validPositions.length)
                ];

                targetIndices.splice(position, 0, bonusIndex);
            }
        }

        revealNextTarget(p2);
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
    }

    initBars($(".group").first());

    function startLoop(group, resume = false){
        if (isRunning || isAdvancing) return;
        activeGroup = group;
        updateWinRange(group.find(".progressbar2"));
        const bar = group.find(".progressbar");
        if(!resume){
            currentVal = 0;
            direction = 1;
        }
        isRunning = true;
        lastTime = performance.now();
        bar.find(".chef-drop-animation").remove();
        bar.removeClass("is-stopped");
        bar.toggleClass("is-reversing", direction === -1);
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

                let image = loseImage;

                if(tile.hasClass("is-visited")){
                    image = revealImage;
                } else if(tile.hasClass("is-win-target")){
                    image = winImage;
                }

                tile.find("img").attr("src", image);

                tile.removeClass("is-gif-active is-gif-final");
            });
        }
    }

    function stopLoop(){
        if (!isRunning || isAdvancing) return;
        isRunning = false;

        if(rafId){
            cancelAnimationFrame(rafId);
            rafId = null;
        }

        const currentGroup = activeGroup || $(".group").last();

        const p2 = currentGroup.find(".progressbar2");

        const bar = currentGroup.find(".progressbar");

        bar.find(".chef-drop-animation").remove();

        const dropAnimation = $("<img>", {
            class: "chef-drop-animation",
            src: `img/chef-drop.gif?t=${Date.now()}`,
            alt: ""
        });

        bar.find(".ui-progressbar-value").append(dropAnimation);

        bar.addClass("is-stopped");
        playSound("serve");

        updateWinRange(p2);

        const hit = winningRanges.find(range => 
            currentVal >= range.start && currentVal <= range.end
        );

        if (hit){
            const hitTile = $(hit.element);

            hitTile.addClass("is-visited");

            updateWinRange(p2);

            targetPosition++;

            if(targetPosition < targetIndices.length){

                isAdvancing = true;

                setTimeout(() => {
                    hitTile.find("img").attr("src", revealImage);

                    playSound("success");

                    revealNextTarget(p2);

                    isAdvancing = false;

                    startLoop(currentGroup, true);
                }, hitPause);

                return;
            }

            isAdvancing = true;

            setTimeout(() => {
                clearRevealTimers(currentGroup);


                p2.addClass("is-won");

                const tiles = p2.find(".game-tile");

                const lastWinIndex = tiles.index(
                    tiles.filter(".is-win-target").last()
                );

                const orderedTiles = tiles.slice(0, lastWinIndex + 1).get().reverse();

                score++;
                servesPerTable++;

                playSound("roundComplete");

                updateScores();

                if(score === 1){
                    $(".mobile-tip, .desktop-tip").remove();
                }

                speedPerSec = Math.min(baseSpeed + (score * speedIncrease), maxSpeed);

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

                    updateScores();

                    // Smoothly scroll to newly created group
                    $("html, body").animate({
                        scrollTop: newGroup.offset().top
                    }, 2000).promise().done(function(){
                        isAdvancing = false;

                        $("#dialog").dialog("option", "title", "Round " + (score + 1));
                        $("#dialog .dialog-heading").text("Great Job!");
                        $("#dialog .dialog-description").text("Get ready for the next round");
                        $("#dialog .js-start").text("Continue");
                        $("#dialog").dialog("open");
                    });
                }, totalDelay);    
            }, hitPause);
        } else {

            p2.find(".game-tile").removeClass("is-visited is-win-target").find("img").attr("src", loseImage);

            servesPerTable = 1;
            targetIndices = [...chosenTables];
            targetPosition = 0;

            revealNextTarget(p2);

            updateWinRange(p2);

            $("#dialog").dialog("option", "title", "Try Again");
            $("#dialog .dialog-heading").text("Game Over");
            $("#dialog .dialog-description").html(
                "You lost! Better luck next time." +
                "<p>Final Score: " + score + "</p>" +
                "<p>High Score: " + highScore + "</p>"
            );
            $("#dialog .js-start").text("Try Again");
            gameOver = true;
            playSound("gameOver");
            updateScores();
            $("#dialog").dialog("open");
        }
    }

    $(document).on("click", ".js-start", function(e){
        e.preventDefault();
        e.stopPropagation();
        if (isRunning || isAdvancing) return;
        playSound("start");
        if(gameOver){
            score = 0;
            speedPerSec = baseSpeed;
            gameOver = false;
            updateScores();
        }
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

    $(document).on("click", ".js-sound-toggle", function(e){
        e.stopPropagation();
        soundEnabled = !soundEnabled;

        localStorage.setItem(
            "pl_sound",
            soundEnabled ? "on" : "off"
        );

        $(this).text(soundEnabled ? "Sound: On" : "Sound: Off");

        if(!soundEnabled){
            Object.values(sounds).forEach(sound => sound.pause());
        }
    });

});