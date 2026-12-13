
(() => {
    // ========================================
    // QueueLess - Student Dashboard
    // AWS DynamoDB Integration
    // ========================================

    const user = requireRole("student");
    if (!user) return;

    const $ = id => document.getElementById(id);

    let loading = false;
    let currentQueues = [];

    const isActive = token =>
        token.status === "waiting" ||
        token.status === "serving";

    const isMine = token =>
        token.studentId === user.username;

    $("userName").textContent = user.name;

    // ========================================
    // FIND MY ACTIVE TOKEN
    // ========================================

    function findMyToken(queue) {
        return queue.tokens.find(
            token => isMine(token) && isActive(token)
        ) || null;
    }

    // ========================================
    // RENDER STUDENT DASHBOARD
    // ========================================

    async function render() {
        if (loading) return;

        loading = true;

        try {
            const result = await getQueues();
            currentQueues = result.queues;

            let tickets = "";
            let cards = "";

            for (const queue of currentQueues) {
                const code = queue.code;
                const dept = DEPARTMENTS[code];

                if (!dept) continue;

                const waiting = waitingList(queue);
                const serving = servingToken(queue);
                const mine = findMyToken(queue);

                // =================================
                // MY ACTIVE TOKEN
                // =================================

                if (mine) {
                    const index = waiting.findIndex(
                        token => token.id === mine.id
                    );

                    const ahead =
                        index + (serving ? 1 : 0);

                    tickets += `
                        <article class="ticket ${
                            mine.status === "serving"
                                ? "serving"
                                : ""
                        }">

                            <span>
                                ${escapeHTML(dept.name)}
                            </span>

                            <strong>
                                ${escapeHTML(mine.id)}
                            </strong>

                            ${
                                mine.status === "serving"
                                    ? `
                                        <span>
                                            It's your turn.
                                            Please go to the counter.
                                        </span>
                                    `
                                    : `
                                        <span>
                                            Queue position:
                                            ${index + 1}
                                            (${ahead} ahead of you)
                                        </span>

                                        <span>
                                            Estimated wait:
                                            ${
                                                mine.estimatedWait ??
                                                estimateWait(code, queue, index)
                                            } min
                                        </span>

                                        <button
                                            class="btn light"
                                            data-cancel="${escapeHTML(code)}"
                                            data-token="${escapeHTML(mine.id)}"
                                        >
                                            Cancel token
                                        </button>
                                    `
                            }

                        </article>
                    `;
                }

                // =================================
                // DEPARTMENT CARDS
                // =================================

                cards += `
                    <article class="card">

                        <span class="badge">
                            ${escapeHTML(code)}
                        </span>

                        <h3>
                            ${escapeHTML(dept.name)}
                        </h3>

                        <p>
                            Now serving:
                            ${
                                serving
                                    ? escapeHTML(serving.tokenId)
                                    : "none"
                            }

                            <br>

                            Waiting:
                            ${waiting.length}

                            <br>

                            Wait for a new token:
                            ${estimateWait(
                                code,
                                queue,
                                waiting.length
                            )} min
                        </p>

                        <button
                            class="btn primary block"
                            data-get="${escapeHTML(code)}"
                            ${mine ? "disabled" : ""}
                        >
                            ${
                                mine
                                    ? "Token already taken"
                                    : "Get token"
                            }
                        </button>

                    </article>
                `;
            }

            // =====================================
            // UPDATE DASHBOARD
            // =====================================

            $("myTokens").innerHTML =
                tickets ||
                `
                    <p>
                        No active tokens.
                        Choose a department below to get one.
                    </p>
                `;

            $("departments").innerHTML = cards;

            // The current backend does not expose
            // individual completed-token history.
            $("history").innerHTML = `
                <p>
                    Past token history is not available
                    through the current backend API.
                </p>
            `;

        } catch (error) {
            console.error(error);

            $("myTokens").innerHTML = `
                <p class="error">
                    ${escapeHTML(error.message)}
                </p>

                <button class="btn primary" data-refresh>
                    Retry
                </button>
            `;

        } finally {
            loading = false;
        }
    }

    // ========================================
    // STUDENT ACTIONS
    // ========================================

    document.addEventListener("click", async event => {
        const target = event.target.closest(
            "[data-get], [data-cancel], [data-refresh]"
        );

        if (!target || loading) return;

        // Refresh
        if (target.dataset.refresh !== undefined) {
            return render();
        }

        const department = target.dataset.get;
        const cancelDepartment = target.dataset.cancel;

        loading = true;

        try {
            // =================================
            // GENERATE TOKEN
            // =================================

            if (department) {
                if (!DEPARTMENTS[department]) return;

                const queue = currentQueues.find(
                    item => item.code === department
                );

                if (queue && findMyToken(queue)) {
                    $("message").textContent =
                        "You already have an active token.";

                    return;
                }

                const result = await generateToken(
                    department,
                    user
                );

                $("message").textContent =
                    result.message +
                    ": " +
                    result.token.tokenId;
            }

            // =================================
            // CANCEL TOKEN
            // =================================

            if (cancelDepartment) {
                const tokenId = target.dataset.token;

                if (!tokenId) return;

                if (
                    !confirm(
                        `Cancel token ${tokenId}?`
                    )
                ) return;

                const result = await cancelToken(
                    cancelDepartment,
                    tokenId,
                    user
                );

                $("message").textContent =
                    result.message;
            }

        } catch (error) {
            console.error(error);

            $("message").textContent = error.message;

        } finally {
            loading = false;
            await render();
        }
    });

    // Initial load
    render();

})();
