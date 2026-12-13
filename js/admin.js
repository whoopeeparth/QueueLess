
(() => {
    // ========================================
    // QueueLess - Admin Dashboard
    // AWS API Gateway + Lambda + DynamoDB
    // ========================================

    const user = requireRole("admin");
    if (!user) return;

    const $ = id => document.getElementById(id);

    let selected = "ADM";
    let loading = false;

    $("userName").textContent = user.name;

    // ========================================
    // DISABLE OLD LOCAL STORAGE RESET BUTTON
    // ========================================

    const resetButton = $("resetBtn");

    if (resetButton) {
        resetButton.hidden = true;
    }

    // ========================================
    // RENDER ADMIN DASHBOARD
    // ========================================

    async function render() {
        if (loading) return;

        loading = true;

        try {
            // Fetch latest queue information from AWS
            const result = await getQueues();
            const queues = result.queues || [];

            // =================================
            // DEPARTMENT TABS
            // =================================

            $("tabs").innerHTML = queues.map(queue => {

                const code = queue.code;
                const dept = DEPARTMENTS[code];

                if (!dept) return "";

                const serving = servingToken(queue);
                const waiting = waitingList(queue);

                return `
                    <button
                        class="card tab ${
                            code === selected ? "active" : ""
                        }"
                        data-tab="${escapeHTML(code)}"
                    >

                        <span class="badge">
                            ${escapeHTML(code)}
                        </span>

                        <strong>
                            ${escapeHTML(dept.name)}
                        </strong>

                        Waiting:
                        ${waiting.length}

                        <br>

                        Serving:
                        ${
                            serving
                                ? escapeHTML(serving.id)
                                : "none"
                        }

                    </button>
                `;

            }).join("");

            // =================================
            // SELECTED DEPARTMENT
            // =================================

            const queue = queues.find(
                item => item.code === selected
            );

            if (!queue) {
                $("panel").innerHTML = `
                    <div class="card">
                        <p>Department information unavailable.</p>
                    </div>
                `;
                return;
            }

            const dept = DEPARTMENTS[selected];

            const serving = servingToken(queue);
            const waiting = waitingList(queue);

            // =================================
            // QUEUE STATISTICS
            // =================================

            const completed = queue.completed || 0;
            const skipped = queue.skipped || 0;
            const cancelled = queue.cancelled || 0;

            // =================================
            // WAITING STUDENT TABLE
            // =================================

            const rows = waiting.map((token, index) => {

                const waitTime =
                    token.estimatedWait ??
                    estimateWait(selected, queue, index);

                return `
                    <tr>

                        <td>
                            ${index + 1}
                        </td>

                        <td>
                            <b>
                                ${escapeHTML(token.id)}
                            </b>
                        </td>

                        <td>
                            ${escapeHTML(token.name)}
                        </td>

                        <td>
                            ${escapeHTML(token.studentId)}
                        </td>

                        <td>
                            ${waitTime} min
                        </td>

                    </tr>
                `;

            }).join("");

            // =================================
            // ADMIN CONTROL PANEL
            // =================================

            $("panel").innerHTML = `

                <div class="control">

                    <div>

                        <!-- NOW SERVING TICKET -->

                        <div class="ticket serving">

                            <span>
                                Now serving
                            </span>

                            <strong>
                                ${
                                    serving
                                        ? escapeHTML(serving.id)
                                        : "---"
                                }
                            </strong>

                            <span>
                                ${
                                    serving
                                        ? escapeHTML(serving.name)
                                        : "Counter is free"
                                }
                            </span>

                        </div>

                        <!-- CALL NEXT -->

                        <button
                            class="btn primary"
                            data-action="next"
                            ${
                                serving || !waiting.length
                                    ? "disabled"
                                    : ""
                            }
                        >
                            Call next token
                        </button>

                        <!-- COMPLETE -->

                        <button
                            class="btn outline"
                            data-action="completed"
                            ${serving ? "" : "disabled"}
                        >
                            Complete token
                        </button>

                        <!-- SKIP -->

                        <button
                            class="btn danger"
                            data-action="skipped"
                            ${serving ? "" : "disabled"}
                        >
                            Skip token
                        </button>

                    </div>

                    <!-- QUEUE DETAILS -->

                    <div class="card">

                        <h3>
                            ${escapeHTML(dept.name)} queue
                        </h3>

                        <p>
                            Completed: ${completed},
                            skipped: ${skipped},
                            cancelled: ${cancelled}
                        </p>

                        <div class="table-wrap">

                            ${
                                rows
                                    ? `

                                        <table>

                                            <thead>
                                                <tr>
                                                    <th>Position</th>
                                                    <th>Token</th>
                                                    <th>Student</th>
                                                    <th>Student ID</th>
                                                    <th>Est. wait</th>
                                                </tr>
                                            </thead>

                                            <tbody>
                                                ${rows}
                                            </tbody>

                                        </table>

                                    `
                                    : `
                                        <p>
                                            No students are waiting.
                                        </p>
                                    `
                            }

                        </div>

                    </div>

                </div>
            `;

        } catch (error) {

            console.error("Admin dashboard error:", error);

            $("panel").innerHTML = `

                <div class="card">

                    <p class="error">
                        Unable to load queue:
                        ${escapeHTML(error.message)}
                    </p>

                    <button
                        class="btn primary"
                        data-refresh
                    >
                        Retry
                    </button>

                </div>

            `;

        } finally {
            loading = false;
        }
    }

    // ========================================
    // ADMIN BUTTON ACTIONS
    // ========================================

    document.addEventListener("click", async event => {

        const target = event.target.closest(
            "[data-tab], [data-action], [data-refresh]"
        );

        if (!target || loading) return;

        // =================================
        // REFRESH DASHBOARD
        // =================================

        if (target.dataset.refresh !== undefined) {
            return render();
        }

        // =================================
        // SELECT DEPARTMENT
        // =================================

        if (target.dataset.tab) {

            selected = target.dataset.tab;

            return render();
        }

        // =================================
        // PERFORM ADMIN ACTION
        // =================================

        const action = target.dataset.action;

        if (!action) return;

        loading = true;

        let result = null;
        let actionError = null;

        try {

            // Disable buttons during AWS request
            $("panel").querySelectorAll("button").forEach(button => {
                button.disabled = true;
            });

            // CALL NEXT TOKEN
            if (action === "next") {

                result = await adminNext(selected);

            }

            // COMPLETE CURRENT TOKEN
            else if (action === "completed") {

                result = await adminComplete(selected);

            }

            // SKIP CURRENT TOKEN
            else if (action === "skipped") {

                result = await adminSkip(selected);

            }

        } catch (error) {

            console.error("Admin action error:", error);

            actionError = error.message;

        } finally {

            loading = false;

        }

        // =================================
        // REFRESH FROM AWS
        // =================================

        await render();

        // =================================
        // DISPLAY RESULT
        // =================================

        const message = actionError ||
            (result && result.message);

        if (message) {

            $("panel").insertAdjacentHTML(
                "afterbegin",
                `
                    <p class="${
                        actionError ? "error" : "message"
                    }">
                        ${escapeHTML(message)}
                    </p>
                `
            );

        }

    });

    // ========================================
    // INITIAL DASHBOARD LOAD
    // ========================================

    render();

})();
