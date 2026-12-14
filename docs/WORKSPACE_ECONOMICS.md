# Workspace economics calculator

The workspace calculator models a plan with output units, expected revenue per unit, fixed setup cost, and variable cost per unit. It returns gross revenue, total cost, projected profit/loss, gross margin, return on cost, and break-even units.

All amounts are internal PFO application points. The tool does not convert PFO to Pi or fiat, read a user's wallet, reserve or deduct points, create an order, or promise revenue. Replace every assumption with verified quotes and measured demand before deciding.

Suggested review flow: research/evidence checks the customer problem; finance/unit-economics challenges costs and downside assumptions; builder/test converts the approved plan into milestones and acceptance tests; security/release reviews permissions, secrets, rollout, and rollback.

Inputs are safe-integer validated and arithmetic overflow is rejected. If contribution per unit is non-positive, break-even is unavailable rather than invented.
